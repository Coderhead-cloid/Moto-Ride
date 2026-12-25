import React, { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { ENVIRONMENTS, useGameStore } from '../store/useGameStore';

// Global mesh registries used by PlayerController's real downward Raycaster (no guessing, no clipping!)
export const worldPhysics = {
  roadMeshes: [],
  solidMeshes: [],
  bounds: { minX: -12, maxX: 16, minZ: -245, maxZ: -2 },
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
      return null;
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
        obj.castShadow = n.includes('boulder') || n.includes('detail') || n.includes('peak');
        obj.frustumCulled = false;

        if (obj.material && obj.material.isMeshStandardMaterial) {
          obj.material.side = THREE.DoubleSide;
          obj.material.envMapIntensity = 0.72;
          obj.material.needsUpdate = true;
        }

        if (n.includes('road') || n.includes('shoulder')) {
          roads.push(obj);
        } else if (n.includes('terrain') || n.includes('valley') || n.includes('boulder')) {
          solids.push(obj);
        }
      }
    });

    // Compute exact drivable bounds from the real road mesh(es)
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

    console.log(
      `[Environment] Loaded REAL GLB: ${envCfg.envFile} | roads=${roads.length} | solids=${solids.length} | roadZ=(${roadBox.min.z.toFixed(1)} .. ${roadBox.max.z.toFixed(1)})`
    );
    return clone;
  }, [gltf, envCfg]);

  return <primitive object={prepared} position={[0, 0, 0]} />;
}

export function EnvironmentWorld() {
  const selectedEnvId = useGameStore((s) => s.selectedEnvId);
  const envCfg = ENVIRONMENTS.find((e) => e.id === selectedEnvId) || ENVIRONMENTS[0];

  return (
    <group name="real_ladakh_world">
      <EnvErrorBoundary key={envCfg.id} file={envCfg.envFile}>
        <React.Suspense fallback={null}>
          <RealLadakhWorld envCfg={envCfg} />
        </React.Suspense>
      </EnvErrorBoundary>
    </group>
  );
}
