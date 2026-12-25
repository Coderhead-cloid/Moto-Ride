import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { BIKES, CHECKPOINTS, ROADSIDE_STOPS, useGameStore } from '../store/useGameStore';
import { audioEngine } from '../utils/audio';

const _camTarget = new THREE.Vector3();
const _lookAt = new THREE.Vector3();

export function PlayerController() {
  const { camera, gl, size } = useThree();
  const dragRef = useRef({ active: false, pointerId: null, lastX: 0, lastY: 0 });
  const hudSyncRef = useRef(0);
  const lastGearRef = useRef(1);
  const lastBikeRef = useRef('');

  // Smooth multi-touch safe mouse/touch drag look (works for ON_FOOT right-side look & 3rd-person orbit!)
  useEffect(() => {
    const dom = gl.domElement;
    const onDown = (e) => {
      if (dragRef.current.active) return;
      dragRef.current.active = true;
      dragRef.current.pointerId = e.pointerId;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
    };
    const onUp = (e) => {
      if (dragRef.current.pointerId === e.pointerId || e.type === 'pointercancel') {
        dragRef.current.active = false;
        dragRef.current.pointerId = null;
      }
    };
    const onMove = (e) => {
      const store = useGameStore.getState();
      if (!store.started) return;

      let dx = 0;
      let dy = 0;
      if (document.pointerLockElement === dom) {
        dx = e.movementX || 0;
        dy = e.movementY || 0;
      } else if (dragRef.current.active && dragRef.current.pointerId === e.pointerId) {
        dx = e.clientX - dragRef.current.lastX;
        dy = e.clientY - dragRef.current.lastY;
        dragRef.current.lastX = e.clientX;
        dragRef.current.lastY = e.clientY;
      } else {
        return;
      }

      if (store.mode === 'ON_FOOT') {
        store.playerYaw -= dx * 0.0048;
        store.playerPitch = Math.max(-0.92, Math.min(0.92, store.playerPitch - dy * 0.004));
      } else {
        store.cameraYawOffset -= dx * 0.005;
      }
    };

    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('pointermove', onMove);
    return () => {
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('pointermove', onMove);
    };
  }, [gl]);

  // Smooth damped physics & dual camera loop (ZERO React setState inside useFrame!)
  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const s = useGameStore.getState();
    const t = state.clock.elapsedTime;

    // Responsive FOV for portrait phones vs landscape desktop
    const aspect = size.width / Math.max(1, size.height);
    const wantFov = s.cameraMode === 'FIRST_PERSON' && aspect < 0.85 ? 78 : aspect < 0.85 ? 70 : 58;
    if (Math.abs(camera.fov - wantFov) > 0.2) {
      camera.fov = wantFov;
      camera.updateProjectionMatrix();
    }

    if (s.mode === 'ON_BIKE') {
      const [bx, by, bz] = s.bikeTransform.position;
      let rotY = s.bikeTransform.rotationY;
      let speed = s.speed;
      let steer = s.steerAngle;
      let odo = s.odometerKm;

      // Surface awareness: asphalt central corridor vs dirt/sandy shoulders
      const isOffRoad = Math.abs(bx) > 5.8;
      s.isOffRoad = isOffRoad;

      if (s.started) {
        const boost = s.input.sprint ? 1.15 : 1.0;
        const targetThrottle = s.input.forward ? 1 : 0;
        const targetBrake = s.input.backward ? 1 : 0;
        s.throttle = THREE.MathUtils.damp(s.throttle, targetThrottle, 9, dt);
        s.brake = THREE.MathUtils.damp(s.brake, targetBrake, 10, dt);

        if (s.throttle > 0.05) {
          const dragPenalty = isOffRoad ? 0.72 : 1.0;
          speed += 36 * boost * dragPenalty * s.throttle * (1 - speed / (isOffRoad ? 140 : 205)) * dt;
        }
        if (s.brake > 0.05) {
          if (speed > 2) {
            speed -= (58 * s.brake + (isOffRoad ? 10 : 0)) * dt;
          } else {
            speed = Math.max(-14, speed - 18 * s.brake * dt);
          }
        }
        if (!s.input.forward && !s.input.backward) {
          // Natural engine braking & coasting drag
          const drag = isOffRoad ? 1.45 : 0.65;
          speed = THREE.MathUtils.damp(speed, 0, drag, dt);
          if (Math.abs(speed) < 0.2) speed = 0;
        }
        speed = Math.max(-14, Math.min(160, speed));

        // Exponentially damped steering with speed-sensitive turn radius
        const steerTarget = (s.input.left ? 1 : 0) - (s.input.right ? 1 : 0);
        steer = THREE.MathUtils.damp(steer, steerTarget, 7.5, dt);

        const speedAbs = Math.abs(speed);
        if (speedAbs > 0.5) {
          const dir = speed >= 0 ? 1 : -1;
          // Tighter turning at low speeds, wider stable carving lean at high speeds
          const turnRate = THREE.MathUtils.lerp(1.45, 0.72, Math.min(1, speedAbs / 120));
          rotY += steer * dir * turnRate * dt;
        }

        const fwdX = -Math.sin(rotY);
        const fwdZ = -Math.cos(rotY);
        const ms = speed / 3.6;
        const nx = Math.max(-520, Math.min(520, bx + fwdX * ms * dt));
        const nz = Math.max(-520, Math.min(520, bz + fwdZ * ms * dt));

        s.bikeTransform.position[0] = nx;
        s.bikeTransform.position[1] = by;
        s.bikeTransform.position[2] = nz;
        s.bikeTransform.rotationY = rotY;
        odo += Math.abs(ms * dt) / 1000;
      } else {
        steer = THREE.MathUtils.damp(steer, 0, 6, dt);
      }

      const speedAbs = Math.abs(s.speed);
      const gear = speedAbs < 2 ? 1 : Math.min(5, Math.ceil((speedAbs / 160) * 5));
      if (gear !== lastGearRef.current && s.started) {
        audioEngine.playShiftBlip();
        lastGearRef.current = gear;
      }

      // Sync bike-specific engine sound profile
      if (s.selectedBikeId !== lastBikeRef.current) {
        lastBikeRef.current = s.selectedBikeId;
        const bCfg = BIKES.find((b) => b.id === s.selectedBikeId);
        audioEngine.setEngineProfile(bCfg?.engineProfile || 'twin_deep');
      }

      // Survival loop: gentle Fuel & high-altitude Warmth drain while riding
      if (s.started && speedAbs > 1) {
        s.fuel = Math.max(0, s.fuel - (speedAbs / 3.6) * dt * 0.045);
        s.warmth = Math.max(0, s.warmth - dt * 0.25);
      }

      // Checkpoint progression
      const curCp = CHECKPOINTS[s.checkpointIdx];
      if (curCp && s.bikeTransform.position[2] <= curCp.z + 6) {
        s.checkpointIdx = Math.min(CHECKPOINTS.length - 1, s.checkpointIdx + 1);
        useGameStore.getState().showToast(`✅ Reached ${curCp.name}!`);
        audioEngine.playChime();
      }
      const span = 160 / 5;
      const frac = speedAbs < 1 ? 0 : (speedAbs % span) / span;
      const targetRpm = Math.min(8500, 1100 + (speedAbs < 1 ? 0 : 1700 + frac * 5400) + s.throttle * 420);
      const rpm = THREE.MathUtils.damp(s.rpm, targetRpm, 9, dt);

      const targetLean = steer * 0.28 * Math.min(1, speedAbs / 45);
      const lean = THREE.MathUtils.damp(s.lean, targetLean, 7, dt);

      // Subtle suspension pitch: nose-dive under hard braking, rear squat under hard acceleration
      const targetPitch = (s.throttle * 0.025 - s.brake * 0.042) * Math.min(1, 0.25 + speedAbs / 60);
      const pitch = THREE.MathUtils.damp(s.pitch, targetPitch, 8, dt);

      s.speed = speed;
      s.rpm = rpm;
      s.gear = gear;
      s.steerAngle = steer;
      s.lean = lean;
      s.pitch = pitch;
      s.odometerKm = odo;
      s.nearBike = true;

      if (!dragRef.current.active && speedAbs > 8) {
        s.cameraYawOffset = THREE.MathUtils.damp(s.cameraYawOffset, 0, 3.2, dt);
      }

      const [cx, cy, cz] = s.bikeTransform.position;
      if (!s.started) {
        // Default 3P spawn framing: full 3D cafe racer, road, lake & sky clearly visible!
        camera.position.set(cx, cy + 1.8, cz + 4.5);
        camera.lookAt(cx, cy + 0.8, cz);
      } else if (s.cameraMode === 'FIRST_PERSON') {
        const fwdX = -Math.sin(rotY);
        const fwdZ = -Math.cos(rotY);
        const bumpAmp = isOffRoad ? 0.016 : 0.005;
        const bob = Math.sin(t * (isOffRoad ? 22 : 14)) * bumpAmp * Math.min(1, speedAbs / 24);
        camera.position.set(cx - fwdX * 0.22, cy + 1.38 + bob, cz - fwdZ * 0.22);
        _lookAt.set(cx + fwdX * 14, cy + 1.12 + pitch * 1.4, cz + fwdZ * 14);
        camera.lookAt(_lookAt);
        camera.rotation.z = lean * 0.36;
      } else {
        // Spring-damped 3rd-person chase camera behind & slightly above the bike
        const orbitYaw = rotY + s.cameraYawOffset;
        _camTarget.set(
          cx + Math.sin(orbitYaw) * 4.5,
          cy + 1.85 - pitch * 0.6,
          cz + Math.cos(orbitYaw) * 4.5
        );
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTarget.x, 7.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTarget.y, 7.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTarget.z, 7.5, dt);
        _lookAt.set(cx, cy + 0.85, cz);
        camera.lookAt(_lookAt);
      }
    } else {
      // ON_FOOT Free-Roam Walking (smooth eye-height exploration)
      const [px, py, pz] = s.playerPosition;
      const moveSpeed = s.input.sprint ? 9.2 : 4.4;
      const fwd = (s.input.forward ? 1 : 0) - (s.input.backward ? 1 : 0);
      const strafe = (s.input.right ? 1 : 0) - (s.input.left ? 1 : 0);

      let nx = px;
      let nz = pz;
      if (fwd !== 0 || strafe !== 0) {
        const sinY = Math.sin(s.playerYaw);
        const cosY = Math.cos(s.playerYaw);
        nx += (-sinY * fwd + cosY * strafe) * moveSpeed * dt;
        nz += (-cosY * fwd - sinY * strafe) * moveSpeed * dt;
      }
      nx = Math.max(-520, Math.min(520, nx));
      nz = Math.max(-520, Math.min(520, nz));
      s.playerPosition[0] = nx;
      s.playerPosition[1] = 1.65;
      s.playerPosition[2] = nz;

      const walkBob = (fwd !== 0 || strafe !== 0) ? Math.sin(t * 9.5) * 0.045 : 0;
      camera.position.set(nx, py + walkBob, nz);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = s.playerYaw;
      camera.rotation.x = s.playerPitch;
      camera.rotation.z = 0;

      const [bx, , bz] = s.bikeTransform.position;
      s.nearBike = Math.hypot(nx - bx, nz - bz) < 4.0;
    }

    // Nearby roadside stop detection (works both ON_BIKE and ON_FOOT!)
    const actorX = s.mode === 'ON_BIKE' ? s.bikeTransform.position[0] : s.playerPosition[0];
    const actorZ = s.mode === 'ON_BIKE' ? s.bikeTransform.position[2] : s.playerPosition[2];
    let foundStop = null;
    for (let i = 0; i < ROADSIDE_STOPS.length; i++) {
      const st = ROADSIDE_STOPS[i];
      if (Math.hypot(actorX - st.pos[0], actorZ - st.pos[2]) <= st.radius) {
        foundStop = st;
        break;
      }
    }
    s.activeStop = foundStop;

    const isWalking = s.mode === 'ON_FOOT' && (s.input.forward || s.input.backward || s.input.left || s.input.right);
    audioEngine.update(dt, {
      speed: Math.abs(s.speed),
      rpm: s.rpm,
      throttle: s.throttle,
      onBike: s.mode === 'ON_BIKE',
      started: s.started,
      walking: isWalking,
    });

    // Throttled HUD sync (~8 Hz)
    hudSyncRef.current += dt;
    if (hudSyncRef.current > 0.12 && s.started) {
      hudSyncRef.current = 0;
      useGameStore.setState({
        speed: Math.round(Math.abs(s.speed)),
        gear: s.gear,
        fuel: Math.round(s.fuel),
        warmth: Math.round(s.warmth),
        checkpointIdx: s.checkpointIdx,
        activeStop: s.activeStop,
        odometerKm: s.odometerKm,
        nearBike: s.nearBike,
      });
    }
  });

  return null;
}
