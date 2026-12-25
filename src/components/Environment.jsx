import React, { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ENVIRONMENTS, GRAPHICS_PRESETS, useGameStore } from '../store/useGameStore';

function GroundedEnvGLB({ file, label, receiveOnly = false }) {
  const gltf = useGLTF(file);

  const prepared = useMemo(() => {
    const clone = gltf.scene.clone(true);
    console.log(`[Assets] Loaded environment GLB: ${file} (${label})`);
    clone.traverse((obj) => {
      if (obj.isMesh) {
        obj.receiveShadow = true;
        obj.castShadow = !receiveOnly;
        if (obj.material && obj.material.isMeshStandardMaterial) {
          obj.material.envMapIntensity = 0.85;
        }
      }
    });
    return clone;
  }, [gltf, file, label, receiveOnly]);

  return <primitive object={prepared} />;
}

function LadakhSkyDomeGLB() {
  const gltf = useGLTF('/glb/EN_LadakhSkyDome.glb');
  const dome = useMemo(() => {
    const clone = gltf.scene.clone(true);
    console.log('[Assets] Loaded sky dome GLB: /glb/EN_LadakhSkyDome.glb');
    clone.scale.setScalar(8);
    clone.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        obj.material.side = THREE.BackSide;
        obj.material.depthWrite = false;
        obj.material.fog = false;
      }
    });
    return clone;
  }, [gltf]);
  return <primitive object={dome} />;
}

export function EnvironmentWorld() {
  const selectedEnvId = useGameStore((s) => s.selectedEnvId);
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const preset = GRAPHICS_PRESETS[graphicsQuality] || GRAPHICS_PRESETS.high;
  const envCfg = ENVIRONMENTS.find((e) => e.id === selectedEnvId) || ENVIRONMENTS[0];
  const waterRef = useRef();

  // Animated turquoise Pangong-style lake surface
  useFrame((state) => {
    if (waterRef.current) {
      waterRef.current.position.y = -2.6 + Math.sin(state.clock.elapsedTime * 0.65) * 0.08;
    }
  });

  // Arid Ladakh valley ground plane with vertex-color height undulation (zero flat gray void!)
  const valleyGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1600, 1600, 64, 64);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = [];
    const cSand = new THREE.Color('#b7966e');
    const cOchre = new THREE.Color('#8c6d4d');
    const cRock = new THREE.Color('#6b553f');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const d = Math.hypot(x, z);
      // Keep central riding zone flat near y = -0.08 so exported GLB road & bike stay grounded cleanly!
      let y = -0.08;
      if (d > 140) {
        const edge = Math.min(1, (d - 140) / 280);
        const ridge =
          Math.sin(x * 0.012) * Math.cos(z * 0.011) * 28 +
          Math.sin(x * 0.028 + z * 0.02) * 14;
        y = -0.08 + edge * edge * (65 + Math.abs(ridge));
      }
      pos.setY(i, y);

      if (y > 42) tmp.copy(cOchre).lerp(cRock, Math.min(1, (y - 42) / 40));
      else tmp.copy(cSand).lerp(cOchre, Math.min(1, Math.max(0, y / 42)));
      colors.push(tmp.r, tmp.g, tmp.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => () => valleyGeo.dispose(), [valleyGeo]);

  // Distant snow-capped peaks silhouette ring
  const peaks = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = 640 + (i % 3) * 55;
      const h = 135 + ((i * 41) % 90);
      arr.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, h, w: 170 + (i % 4) * 30, ry: a });
    }
    return arr;
  }, []);

  return (
    <group>
      {/* Real Ladakh Sky Dome GLB */}
      <React.Suspense fallback={null}>
        <LadakhSkyDomeGLB />
      </React.Suspense>

      {/* Real Exported Ladakh Environment & Road GLBs from ./glb/ */}
      <React.Suspense fallback={null}>
        <GroundedEnvGLB file={envCfg.envFile} label={`${envCfg.label} Terrain`} />
        <GroundedEnvGLB file={envCfg.roadFile} label={`${envCfg.label} Road`} receiveOnly />
      </React.Suspense>

      {/* Extended Free-Roam Arid Valley Terrain */}
      <mesh geometry={valleyGeo} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.96} metalness={0.02} />
      </mesh>

      {/* Wide Reflective Turquoise Pangong-Style Alpine Lake (Left Side) */}
      <mesh ref={waterRef} rotation={[-Math.PI / 2, 0, 0]} position={[-240, -2.6, -40]} receiveShadow>
        <planeGeometry args={[560, 1200]} />
        <meshPhysicalMaterial
          color="#138aa8"
          roughness={0.12}
          metalness={0.25}
          clearcoat={preset.waterClearcoat}
          clearcoatRoughness={0.15}
        />
      </mesh>

      {/* Distant Snow-Capped Himalayan Peaks */}
      {peaks.map((pk, idx) => (
        <group key={idx} position={[pk.x, -6, pk.z]} rotation={[0, pk.ry, 0]}>
          <mesh>
            <coneGeometry args={[pk.w, pk.h, 6]} />
            <meshStandardMaterial color="#876d53" roughness={0.95} />
          </mesh>
          <mesh position={[0, pk.h * 0.35, 0]}>
            <coneGeometry args={[pk.w * 0.38, pk.h * 0.36, 6]} />
            <meshStandardMaterial color="#eff4f8" roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
