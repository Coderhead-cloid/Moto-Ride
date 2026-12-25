import { useEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Environment, Lightformer, Sky, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { EnvironmentWorld } from './Environment';
import { Motorcycle } from './Motorcycle';
import { PlayerController } from './PlayerController';
import { Birds } from './Birds';
import { RoadsideStops } from './RoadsideStops';
import { GRAPHICS_PRESETS, TIME_PRESETS, useGameStore } from '../store/useGameStore';

function GraphicsUpdater() {
  const quality = useGameStore((s) => s.graphicsQuality);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const { gl, scene } = useThree();

  useEffect(() => {
    const preset = GRAPHICS_PRESETS[quality] || GRAPHICS_PRESETS.high;
    const tod = TIME_PRESETS[timeOfDay] || TIME_PRESETS.midday;
    const maxDpr = Array.isArray(preset.dpr) ? preset.dpr[1] : preset.dpr;
    const targetDpr = Math.min(window.devicePixelRatio || 1, maxDpr);

    gl.setPixelRatio(targetDpr);
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 0.95;
    gl.shadowMap.enabled = preset.shadows;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.shadowMap.needsUpdate = true;

    scene.background = new THREE.Color(tod.bg);
  }, [quality, timeOfDay, gl, scene]);

  return null;
}

export function Scene() {
  const quality = useGameStore((s) => s.graphicsQuality);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const preset = GRAPHICS_PRESETS[quality] || GRAPHICS_PRESETS.high;
  const tod = TIME_PRESETS[timeOfDay] || TIME_PRESETS.midday;

  const fogNear = quality === 'low' ? 70 : quality === 'medium' ? 90 : quality === 'high' ? 110 : 140;
  const fogFar = quality === 'low' ? 300 : quality === 'medium' ? 400 : quality === 'high' ? 500 : 650;
  const envIntensity = tod.night
    ? 0.25
    : quality === 'low' ? 0.25 : quality === 'medium' ? 0.45 : quality === 'high' ? 0.65 : 0.8;

  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{ fov: 56, near: 0.1, far: 1600, position: [0, 1.8, 4.5] }}
      gl={{
        antialias: true,
        preserveDrawingBuffer: true, // enables clean Photo Mode PNG screenshots!
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 0.95,
        powerPreference: 'high-performance',
      }}
    >
      <GraphicsUpdater />

      <color attach="background" args={[tod.bg]} />
      {!tod.night ? (
        <Sky
          sunPosition={tod.sunPos}
          turbidity={timeOfDay === 'sunset' ? 6 : 2.2}
          rayleigh={timeOfDay === 'golden' ? 2.2 : 1.4}
          mieCoefficient={0.002}
          mieDirectionalG={0.8}
        />
      ) : (
        <Stars radius={260} depth={60} count={1400} factor={3.5} fade />
      )}

      <Environment resolution={128} frames={1} environmentIntensity={envIntensity}>
        <Lightformer form="rect" intensity={1.2} position={[0, 12, -10]} scale={[24, 12, 1]} color="#8ec5ff" />
        <Lightformer form="circle" intensity={1.8} position={[18, 14, -14]} scale={6} color="#fff2d6" />
        <Lightformer form="rect" intensity={0.6} position={[0, -6, 0]} scale={[32, 32, 1]} color="#9d8462" />
      </Environment>

      <fog attach="fog" args={[tod.fog, fogNear, fogFar]} />

      <hemisphereLight args={[tod.hemiSky, '#7c6853', tod.hemiInt]} />
      <directionalLight
        castShadow={preset.shadows}
        position={tod.sunPos}
        intensity={tod.sunInt}
        color={tod.sunColor}
        shadow-mapSize={[Math.max(256, preset.shadowMapSize || 256), Math.max(256, preset.shadowMapSize || 256)]}
        shadow-camera-near={10}
        shadow-camera-far={420}
        shadow-camera-left={-90}
        shadow-camera-right={90}
        shadow-camera-top={90}
        shadow-camera-bottom={-90}
        shadow-bias={-0.0004}
      />

      <EnvironmentWorld />
      <RoadsideStops />
      <Birds />
      <Motorcycle />
      <PlayerController />
    </Canvas>
  );
}
