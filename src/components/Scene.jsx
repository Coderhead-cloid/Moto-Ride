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

  return (
    <Canvas
      key={`canvas_${preset.shadows}`}
      shadows={preset.shadows}
      dpr={preset.dpr}
      camera={{ fov: 58, near: 0.08, far: 1600, position: [0, 1.5, 4] }}
      gl={{
        antialias: quality !== 'low',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.1,
        shadowMap: { enabled: preset.shadows, type: THREE.PCFSoftShadowMap },
      }}
    >
      {/* Crisp High-Altitude Ladakh Sky & Reflections */}
      <Sky sunPosition={[120, 75, -90]} turbidity={3.5} rayleigh={1.15} mieCoefficient={0.004} />
      {quality !== 'low' && (
        <Environment resolution={quality === 'ultra' ? 256 : 128} frames={1} environmentIntensity={1.0}>
          <Lightformer form="rect" intensity={2.2} position={[0, 12, -10]} scale={[24, 12, 1]} color="#d9efff" />
          <Lightformer form="circle" intensity={3.5} position={[18, 14, -14]} scale={6} color="#fff2d6" />
          <Lightformer form="rect" intensity={1.1} position={[0, -6, 0]} scale={[32, 32, 1]} color="#a68a64" />
        </Environment>
      )}

      {/* Atmospheric Distance Fog scaled by Graphics Preset */}
      <fogExp2 attach="fog" args={['#b9cbd6', preset.fogDensity]} />

      {/* Warm High-Altitude Sunlight + Cool Sky Hemisphere Fill */}
      <hemisphereLight args={['#8ec5ff', '#7c6853', 0.9]} />
      <directionalLight
        castShadow={preset.shadows}
        position={[95, 115, -65]}
        intensity={2.6}
        color="#fff5e6"
        shadow-mapSize={preset.shadows ? [preset.shadowMapSize, preset.shadowMapSize] : [256, 256]}
        shadow-camera-near={10}
        shadow-camera-far={420}
        shadow-camera-left={-90}
        shadow-camera-right={90}
        shadow-camera-top={90}
        shadow-camera-bottom={-90}
        shadow-bias={-0.0004}
      />

      {/* Real Ladakh Environment & Road GLBs + Pangong Turquoise Lake */}
      <EnvironmentWorld />

      {/* Grounded Ladakh Chai Tapri & Pangong View Dhaba */}
      <RoadsideStops />

      {/* Animated Mountain Bird Flocks */}
      <Birds />

      {/* Real Cafe Racer / ADV Motorcycle GLB */}
      <Motorcycle />

      {/* Free-Roam ON_BIKE / ON_FOOT Controller + Dual Cameras */}
      <PlayerController />

      {/* Post-Processing on Ultra Preset */}
      {preset.postprocessing && (
        <EffectComposer multisampling={2}>
          <Bloom mipmapBlur luminanceThreshold={0.95} intensity={0.22} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
