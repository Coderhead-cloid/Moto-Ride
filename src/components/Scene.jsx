import { Canvas } from '@react-three/fiber';
import { Environment, Lightformer, Sky } from '@react-three/drei';
import { EffectComposer, Bloom, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { EnvironmentWorld } from './Environment';
import { Motorcycle } from './Motorcycle';
import { PlayerController } from './PlayerController';
import { Birds } from './Birds';
import { RoadsideStops } from './RoadsideStops';
import { GRAPHICS_PRESETS, useGameStore } from '../store/useGameStore';

export function Scene() {
  const quality = useGameStore((s) => s.graphicsQuality);
  const preset = GRAPHICS_PRESETS[quality] || GRAPHICS_PRESETS.high;

  const fogNear = quality === 'low' ? 65 : quality === 'medium' ? 85 : quality === 'high' ? 105 : 130;
  const fogFar = quality === 'low' ? 280 : quality === 'medium' ? 380 : quality === 'high' ? 480 : 620;

  return (
    <Canvas
      key={`canvas_${preset.shadows}`}
      shadows={preset.shadows}
      dpr={preset.dpr}
      camera={{ fov: 56, near: 0.1, far: 1600, position: [0, 1.8, 4.5] }}
      gl={{
        antialias: quality !== 'low',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 0.95,
        shadowMap: { enabled: preset.shadows, type: THREE.PCFSoftShadowMap },
      }}
    >
      {/* Crisp High-Altitude Blue Sky ALWAYS visible on ALL presets (Low -> Ultra) */}
      <color attach="background" args={['#5ea0db']} />
      <Sky
        sunPosition={[120, 82, -100]}
        turbidity={2.2}
        rayleigh={1.4}
        mieCoefficient={0.002}
        mieDirectionalG={0.8}
      />

      {/* Restrained sky reflections (no overexposure!) */}
      {quality !== 'low' && (
        <Environment resolution={quality === 'ultra' ? 256 : 128} frames={1} environmentIntensity={0.65}>
          <Lightformer form="rect" intensity={1.2} position={[0, 12, -10]} scale={[24, 12, 1]} color="#8ec5ff" />
          <Lightformer form="circle" intensity={1.8} position={[18, 14, -14]} scale={6} color="#fff2d6" />
          <Lightformer form="rect" intensity={0.6} position={[0, -6, 0]} scale={[32, 32, 1]} color="#9d8462" />
        </Environment>
      )}

      {/* Clean blue-sky linear fog so distant ridges soften without swallowing the road */}
      <fog attach="fog" args={['#8eb6d9', fogNear, fogFar]} />

      {/* Warm High-Altitude Sunlight + Cool Sky Hemisphere Fill */}
      <hemisphereLight args={['#93c5fd', '#7c6853', 0.85]} />
      <directionalLight
        castShadow={preset.shadows}
        position={[95, 115, -65]}
        intensity={2.1}
        color="#fff4df"
        shadow-mapSize={preset.shadows ? [preset.shadowMapSize, preset.shadowMapSize] : [256, 256]}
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

      {/* Grounded Ladakh Chai Tapri & Pangong View Dhaba right beside asphalt */}
      <RoadsideStops />

      {/* Animated Mountain Bird Flocks */}
      <Birds />

      {/* Real Cafe Racer / ADV Motorcycle GLB */}
      <Motorcycle />

      {/* Free-Roam ON_BIKE / ON_FOOT Controller + Dual Cameras */}
      <PlayerController />

      {/* Controlled Ultra Post-Processing (ZERO whiteout!) */}
      {preset.postprocessing && (
        <EffectComposer multisampling={0}>
          <Bloom luminanceThreshold={1.5} intensity={0.12} mipmapBlur={false} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
