import React, { useMemo } from 'react';
import { Html, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { ENVIRONMENTS, useGameStore } from '../store/useGameStore';

// Global mesh registries used by PlayerController's downward Raycaster
export const worldPhysics = {
  roadMeshes: [],
  solidMeshes: [],
  bounds: { minX: -12, maxX: 16, minZ: -255, maxZ: -2 },
};

class EnvErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      console.error('Failed to load environment GLB:', this.props.file, this.state.error);
      return (
        <Html center>
          <div className="rounded-xl border border-red-400 bg-black/85 px-4 py-3 text-center text-xs font-bold text-red-200 shadow-xl">
            Failed to load {this.props.file}
          </div>
        </Html>
      );
    }
    return this.props.children;
  }
}

function RealLadakhWorld({ envCfg }) {
  const gltf = useGLTF(envCfg.envFile);

  const prepared = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const roads = [];
    const solids = [];

    clone.updateMatrixWorld(true);
    clone.traverse((obj) => {
      if (obj.isMesh) {
        const n = (obj.name || '').toLowerCase();
        obj.receiveShadow = true;
        obj.castShadow = n.includes('boulder') || n.includes('detail');
        obj.frustumCulled = false;

        // Preserve ALL real baked Blender PBR textures & colors!
        if (obj.material) {
          obj.material.side = THREE.DoubleSide;
          if (obj.material.isMeshStandardMaterial) {
            obj.material.envMapIntensity = 0.85;
            obj.material.needsUpdate = true;
          }
        }

        if (n.includes('road') || n.includes('shoulder')) {
          roads.push(obj);
        } else if (n.includes('terrain') || n.includes('valley') || n.includes('boulder')) {
          solids.push(obj);
        }
      }
    });

    const roadBox = new THREE.Box3();
    for (const rm of roads) {
      rm.updateMatrixWorld(true);
      roadBox.expandByObject(rm);
    }

    worldPhysics.roadMeshes = roads;
    worldPhysics.solidMeshes = solids;
    if (!roadBox.isEmpty()) {
      worldPhysics.bounds = {
        minX: roadBox.min.x + 0.5,
        maxX: roadBox.max.x - 0.5,
        minZ: roadBox.min.z + 6,
        maxZ: roadBox.max.z - 2,
      };
    }

    console.log(`[Environment] Loaded REAL GLB: ${envCfg.envFile} | roads=${roads.length} | solids=${solids.length}`);
    return clone;
  }, [gltf, envCfg]);

  return <primitive object={prepared} position={[0, 0, 0]} />;
}

export function EnvironmentWorld() {
  const selectedEnvId = useGameStore((s) => s.selectedEnvId);
  const envCfg = ENVIRONMENTS.find((e) => e.id === selectedEnvId) || ENVIRONMENTS[0];

  return (
    <group name="real_ladakh_world">
      {/* Subtle safety basin water & distant backdrop so edges never show empty void */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-40, -2.35, -140]}>
        <planeGeometry args={[900, 900]} />
        <meshStandardMaterial color="#138aa8" roughness={0.2} metalness={0.18} />
      </mesh>

      <EnvErrorBoundary key={envCfg.id} file={envCfg.envFile}>
        <React.Suspense
          fallback={
            <Html center>
              <div className="rounded-full border border-white/25 bg-black/75 px-5 py-2 text-xs font-extrabold tracking-wide text-amber-300 backdrop-blur-md">
                Loading {envCfg.label}…
              </div>
            </Html>
          }
        >
          <RealLadakhWorld envCfg={envCfg} />
        </React.Suspense>
      </EnvErrorBoundary>
    </group>
  );
}
