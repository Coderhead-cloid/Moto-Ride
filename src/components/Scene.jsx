import { useEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Environment, Lightformer, Sky } from '@react-three/drei';
import * as THREE from 'three';
import { EnvironmentWorld } from './Environment';
import { Motorcycle } from './Motorcycle';
import { PlayerController } from './PlayerController';
import { Birds } from './Birds';
import { RoadsideStops } from './RoadsideStops';
import { GRAPHICS_PRESETS, useGameStore } from '../store/useGameStore';

// Cleanly updates WebGL renderer & shadow state in-place (ZERO Canvas remount / ZERO white flash!)
function GraphicsUpdater() {
  const quality = useGameStore((s) => s.graphicsQuality);
  const { gl, scene } = useThree();

  useEffect(() => {
    const preset = GRAPHICS_PRESETS[quality] || GRAPHICS_PRESETS.high;
    const maxDpr = Array.isArray(preset.dpr) ? preset.dpr[1] : preset.dpr;
    const targetDpr = Math.min(window.devicePixelRatio || 1, maxDpr);

    gl.setPixelRatio(targetDpr);
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 0.95;
    gl.shadowMap.enabled = preset.shadows;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.shadowMap.needsUpdate = true;

    scene.background = new THREE.Color('#4a90d9');
  }, [quality, gl, scene]);

  return null;
}

export function Scene() {
  const quality = useGameStore((s) => s.graphicsQuality);
  const preset = GRAPHICS_PRESETS[quality] || GRAPHICS_PRESETS.high;

  const fogNear = quality === 'low' ? 70 : quality === 'medium' ? 90 : quality === 'high' ? 110 : 140;
  const fogFar = quality === 'low' ? 300 : quality === 'medium' ? 400 : quality === 'high' ? 500 : 650;
  const envIntensity = quality === 'low' ? 0.25 : quality === 'medium' ? 0.45 : quality === 'high' ? 0.65 : 0.8;

  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{ fov: 56, near: 0.1, far: 1600, position: [0, 1.8, 4.5] }}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 0.95,
        powerPreference: 'high-performance',
      }}
    >
      {/* In-place live graphics updater (Low / Medium / High / Ultra) */}
      <GraphicsUpdater />

      {/* Always-mounted crisp high-altitude blue sky */}
      <color attach="background" args={['#4a90d9']} />
      <Sky
        sunPosition={[120, 82, -100]}
        turbidity={2.2}
        rayleigh={1.4}
        mieCoefficient={0.002}
        mieDirectionalG={0.8}
      />

      {/* Always-mounted subtle IBL reflections scaled smoothly by quality preset */}
      <Environment resolution={128} frames={1} environmentIntensity={envIntensity}>
        <Lightformer form="rect" intensity={1.2} position={[0, 12, -10]} scale={[24, 12, 1]} color="#8ec5ff" />
        <Lightformer form="circle" intensity={1.8} position={[18, 14, -14]} scale={6} color="#fff2d6" />
        <Lightformer form="rect" intensity={0.6} position={[0, -6, 0]} scale={[32, 32, 1]} color="#9d8462" />
      </Environment>

      {/* Crisp sky-matching distance fog */}
      <fog attach="fog" args={['#8eb6d9', fogNear, fogFar]} />

      {/* Warm High-Altitude Sunlight + Cool Sky Hemisphere Fill */}
      <hemisphereLight args={['#93c5fd', '#7c6853', 0.85]} />
      <directionalLight
        castShadow={preset.shadows}
        position={[95, 115, -65]}
        intensity={2.1}
        color="#fff4df"
        shadow-mapSize={[Math.max(256, preset.shadowMapSize || 256), Math.max(256, preset.shadowMapSize || 256)]}
        shadow-camera-near={10}
        shadow-camera-far={420}
        shadow-camera-left={-90}
        shadow-camera-right={90}
        shadow-camera-top={90}
        shadow-camera-bottom={-90}
        shadow-bias={-0.0004}
      />

      {/* Always-visible Highway, Turquoise Lake, Arid Mountains & Real GLB Env */}
      <EnvironmentWorld />

      {/* Grounded Ladakh Chai Tapri & Pangong View Dhaba */}
      <RoadsideStops />

      {/* Animated Mountain Bird Flocks */}
      <Birds />

      {/* Real Cafe Racer / ADV Motorcycle GLB */}
      <Motorcycle />

      {/* Free-Roam ON_BIKE / ON_FOOT Controller + Dual Cameras */}
      <PlayerController />
    </Canvas>
  );
}
