import React, { useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BIKES, useGameStore } from '../store/useGameStore';

class AssetErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      console.error('Failed to load GLB:', this.props.file, this.state.error);
      return null;
    }
    return this.props.children;
  }
}

// Real 3D Repsol Rider GLB (packed 2048x1024 sRGB atlas!)
function RepsolRiderMesh() {
  const gltf = useGLTF('/glb/CH_RepsolRider.glb');
  const riderRef = useRef();

  const preparedRider = useMemo(() => {
    const outer = new THREE.Group();
    const clone = gltf.scene.clone(true);
    // Per asset-manifest.json: export_forward is +Z -> flip PI to face -Z forward down the road!
    clone.rotation.y = Math.PI;
    clone.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    // Scale cleanly to realistic human rider height (~1.75m standing)
    const scale = 1.75 / Math.max(size.y, 0.001);
    clone.scale.setScalar(scale);
    clone.updateMatrixWorld(true);

    const scaled = new THREE.Box3().setFromObject(clone);
    const center = scaled.getCenter(new THREE.Vector3());
    clone.position.x -= center.x;
    clone.position.z -= center.z;
    clone.position.y -= scaled.min.y;

    clone.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.frustumCulled = false;
        if (child.material && child.material.isMeshStandardMaterial) {
          child.material.side = THREE.DoubleSide;
          child.material.envMapIntensity = 0.75;
          child.material.needsUpdate = true;
        }
      }
    });

    outer.add(clone);
    console.log(`[Assets] Loaded rider GLB: /glb/CH_RepsolRider.glb (height=${size.y.toFixed(2)}m)`);
    return outer;
  }, [gltf]);

  // Hide rider in FIRST_PERSON so helmet never blocks camera; seat on bike in THIRD_PERSON!
  useFrame(() => {
    if (!riderRef.current) return;
    const s = useGameStore.getState();
    if (s.mode === 'ON_BIKE') {
      riderRef.current.visible = s.cameraMode === 'THIRD_PERSON';
      riderRef.current.position.set(0, 0.16, 0.18);
      riderRef.current.rotation.set(0.24 + Math.min(0.14, s.speed / 950), 0, 0);
    } else {
      riderRef.current.visible = false;
    }
  });

  return (
    <group ref={riderRef} name="repsol_rider_seated">
      <primitive object={preparedRider} />
    </group>
  );
}

// Dust trail behind rear tire when riding on dirt/sandy shoulders
function ShoulderDust() {
  const count = 32;
  const { geo, vel } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const v = [];
    for (let i = 0; i < count; i++) {
      pos[i * 3 + 1] = -10;
      v.push({ x: 0, y: 0, z: 0, life: 0 });
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return { geo: g, vel: v };
  }, []);

  useFrame((_state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const s = useGameStore.getState();
    const arr = geo.attributes.position.array;
    const kickingDust = s.mode === 'ON_BIKE' && s.isOffRoad && Math.abs(s.speed) > 10;

    for (let i = 0; i < count; i++) {
      const p = vel[i];
      if (p.life > 0) {
        p.life -= dt;
        arr[i * 3] += p.x * dt;
        arr[i * 3 + 1] += p.y * dt;
        arr[i * 3 + 2] += p.z * dt;
      } else if (kickingDust && Math.random() < 0.35) {
        arr[i * 3] = (Math.random() - 0.5) * 0.32;
        arr[i * 3 + 1] = 0.22;
        arr[i * 3 + 2] = 0.95;
        p.x = (Math.random() - 0.5) * 1.4;
        p.y = 0.65 + Math.random() * 1.1;
        p.z = 1.4 + Math.random() * 2.0;
        p.life = 0.45 + Math.random() * 0.35;
      } else {
        arr[i * 3 + 1] = -10;
      }
    }
    geo.attributes.position.needsUpdate = true;
  });

  return (
    <points geometry={geo}>
      <pointsMaterial color="#c9b08a" size={0.28} transparent opacity={0.55} depthWrite={false} />
    </points>
  );
}

function createAutoPBRMaterial(meshName, bikeTankHex) {
  const n = (meshName || '').toLowerCase();

  if (n.includes('tank') || n.includes('fairing') || n.includes('panel') || n.includes('cowl') || n.includes('fender') || n.includes('shroud') || n.includes('body')) {
    return new THREE.MeshPhysicalMaterial({ color: bikeTankHex, metalness: 0.42, roughness: 0.16, clearcoat: 1.0, clearcoatRoughness: 0.08, side: THREE.DoubleSide });
  }
  if (n.includes('tire') || n.includes('tyre') || n.includes('rubber') || n.includes('grip') || n.includes('boot')) {
    return new THREE.MeshStandardMaterial({ color: '#18181b', metalness: 0.0, roughness: 0.88, side: THREE.DoubleSide });
  }
  if (n.includes('seat') || n.includes('saddle') || n.includes('leather')) {
    return new THREE.MeshStandardMaterial({ color: '#5c3a21', metalness: 0.0, roughness: 0.72, side: THREE.DoubleSide });
  }
  if (n.includes('exhaust') || n.includes('pipe') || n.includes('muffler') || n.includes('chrome') || n.includes('rim') || n.includes('spoke') || n.includes('fork') || n.includes('bar') || n.includes('handle') || n.includes('mirror') || n.includes('cap') || n.includes('bezel') || n.includes('lever') || n.includes('disc') || n.includes('shock')) {
    return new THREE.MeshStandardMaterial({ color: '#e5e7eb', metalness: 0.92, roughness: 0.14, side: THREE.DoubleSide });
  }
  if (n.includes('glass') || n.includes('lens') || n.includes('windscreen') || n.includes('visor')) {
    return new THREE.MeshPhysicalMaterial({ color: '#e8f4fc', transparent: true, opacity: 0.45, roughness: 0.08, side: THREE.DoubleSide });
  }
  return new THREE.MeshStandardMaterial({ color: '#3f3f46', metalness: 0.7, roughness: 0.36, side: THREE.DoubleSide });
}

function LoadedMotorcycle({ bike }) {
  const gltf = useGLTF(bike.file);
  const rigRef = useRef();
  const headlightRef = useRef();
  const beamMatRef = useRef();

  const { preparedGroup, wheelMeshes } = useMemo(() => {
    const outer = new THREE.Group();
    const clone = gltf.scene.clone(true);

    const rawBox = new THREE.Box3().setFromObject(clone);
    const rawSize = rawBox.getSize(new THREE.Vector3());

    let rotY = Math.PI;
    if (rawSize.x > rawSize.z) rotY = Math.PI / 2;
    clone.rotation.y = rotY;
    clone.updateMatrixWorld(true);

    const rotBox = new THREE.Box3().setFromObject(clone);
    const rotSize = rotBox.getSize(new THREE.Vector3());
    const maxLen = Math.max(rotSize.x, rotSize.z, 0.001);
    const scale = 2.15 / maxLen;
    clone.scale.setScalar(scale);
    clone.updateMatrixWorld(true);

    const finalBox = new THREE.Box3().setFromObject(clone);
    const center = finalBox.getCenter(new THREE.Vector3());
    clone.position.x -= center.x;
    clone.position.z -= center.z;
    clone.position.y -= finalBox.min.y - 0.02;

    const wheels = [];
    let meshCount = 0;
    clone.traverse((child) => {
      if (child.isMesh) {
        meshCount += 1;
        child.castShadow = true;
        child.receiveShadow = true;
        child.frustumCulled = false;

        const lname = (child.name || '').toLowerCase();
        if (lname.includes('wheel') || lname.includes('tire') || lname.includes('tyre')) {
          wheels.push(child);
        }

        const mat = child.material;
        const hasTexture = mat && (mat.map || mat.normalMap || mat.roughnessMap);
        if (!hasTexture) {
          child.material = createAutoPBRMaterial(child.name, bike.tankHex);
        } else if (mat.isMeshStandardMaterial) {
          mat.side = THREE.DoubleSide;
          mat.envMapIntensity = 0.9;
          mat.needsUpdate = true;
        }
      }
    });

    outer.add(clone);
    console.log(`[Motorcycle] Ready: ${bike.file} | meshes=${meshCount} | wheels=${wheels.length} | scale=${scale.toFixed(3)}`);
    return { preparedGroup: outer, wheelMeshes: wheels };
  }, [gltf, bike]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    if (!rigRef.current) return;
    const s = useGameStore.getState();
    const [bx, by, bz] = s.bikeTransform.position;
    const t = state.clock.elapsedTime;
    const vib = s.mode === 'ON_BIKE' ? (0.001 + (s.rpm / 8500) * 0.002) * (s.speed > 1 ? 1 : 0.35) : 0;

    rigRef.current.position.set(bx, by + Math.sin(t * 32) * vib, bz);
    rigRef.current.rotation.order = 'YXZ';
    rigRef.current.rotation.y = s.bikeTransform.rotationY;
    rigRef.current.rotation.z = s.mode === 'ON_FOOT' ? 0.095 : s.lean;
    rigRef.current.rotation.x = s.mode === 'ON_BIKE' ? s.pitch + Math.sin(t * 7.2) * 0.0025 * (s.speed / 160) : 0;

    // Spin detected wheel meshes with speed
    const omega = (s.speed / 3.6) / 0.34;
    for (let i = 0; i < wheelMeshes.length; i++) {
      wheelMeshes[i].rotation.x -= omega * dt;
    }

    // Headlight beam toggle
    if (headlightRef.current) headlightRef.current.intensity = s.headlightsOn ? 24 : 0;
    if (beamMatRef.current) beamMatRef.current.opacity = s.headlightsOn ? 0.14 : 0;
  });

  return (
    <group ref={rigRef} name="player_motorcycle">
      <primitive object={preparedGroup} />

      {/* Real CH_RepsolRider.glb seated on the bike in 3rd-person! */}
      <AssetErrorBoundary file="/glb/CH_RepsolRider.glb">
        <React.Suspense fallback={null}>
          <RepsolRiderMesh />
        </React.Suspense>
      </AssetErrorBoundary>

      {/* Gravel shoulder dust trail */}
      <ShoulderDust />

      {/* Headlight cone & spotlight (L key or auto on Sunset/Night) */}
      <pointLight ref={headlightRef} position={[0, 1.05, -1.6]} distance={32} intensity={0} color="#fff1c4" />
      <mesh position={[0, 0.85, -11]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[3.4, 20, 14, 1, true]} />
        <meshBasicMaterial
          ref={beamMatRef}
          color="#ffeab8"
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}

export function Motorcycle() {
  const selectedBikeId = useGameStore((s) => s.selectedBikeId);
  const bike = BIKES.find((b) => b.id === selectedBikeId) || BIKES[0];

  return (
    <AssetErrorBoundary key={bike.id} file={bike.file}>
      <React.Suspense fallback={null}>
        <LoadedMotorcycle bike={bike} />
      </React.Suspense>
    </AssetErrorBoundary>
  );
}
