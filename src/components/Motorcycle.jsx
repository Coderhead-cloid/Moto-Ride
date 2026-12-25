import React, { useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BIKES, useGameStore } from '../store/useGameStore';

class BikeErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      console.error('Failed to load motorcycle GLB:', this.props.file, this.state.error);
      window.__BIKE_LOAD_ERROR__ = `${this.props.file}: ${this.state.error.message}`;
      return null;
    }
    return this.props.children;
  }
}

function createAutoPBRMaterial(meshName, bikeTankHex) {
  const n = (meshName || '').toLowerCase();

  if (n.includes('tank') || n.includes('fairing') || n.includes('panel') || n.includes('cowl') || n.includes('fender') || n.includes('shroud') || n.includes('body')) {
    return new THREE.MeshPhysicalMaterial({
      color: bikeTankHex,
      metalness: 0.42,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      side: THREE.DoubleSide,
    });
  }

  if (n.includes('tire') || n.includes('tyre') || n.includes('rubber') || n.includes('grip') || n.includes('boot')) {
    return new THREE.MeshStandardMaterial({
      color: '#18181b',
      metalness: 0.0,
      roughness: 0.88,
      side: THREE.DoubleSide,
    });
  }

  if (n.includes('seat') || n.includes('saddle') || n.includes('leather')) {
    return new THREE.MeshStandardMaterial({
      color: '#5c3a21',
      metalness: 0.0,
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
  }

  if (
    n.includes('exhaust') || n.includes('pipe') || n.includes('muffler') ||
    n.includes('chrome') || n.includes('rim') || n.includes('spoke') ||
    n.includes('fork') || n.includes('bar') || n.includes('handle') ||
    n.includes('mirror') || n.includes('cap') || n.includes('bezel') ||
    n.includes('lever') || n.includes('disc') || n.includes('shock')
  ) {
    return new THREE.MeshStandardMaterial({
      color: '#e5e7eb',
      metalness: 0.92,
      roughness: 0.14,
      side: THREE.DoubleSide,
    });
  }

  if (n.includes('glass') || n.includes('lens') || n.includes('windscreen') || n.includes('visor')) {
    return new THREE.MeshPhysicalMaterial({
      color: '#e8f4fc',
      transparent: true,
      opacity: 0.45,
      roughness: 0.08,
      side: THREE.DoubleSide,
    });
  }

  return new THREE.MeshStandardMaterial({
    color: '#3f3f46',
    metalness: 0.7,
    roughness: 0.36,
    side: THREE.DoubleSide,
  });
}

function LoadedMotorcycle({ bike }) {
  const gltf = useGLTF(bike.file);
  const rigRef = useRef();

  const preparedGroup = useMemo(() => {
    const outer = new THREE.Group();
    const clone = gltf.scene.clone(true);

    // Log raw bounding box for debugging
    const rawBox = new THREE.Box3().setFromObject(clone);
    const rawSize = rawBox.getSize(new THREE.Vector3());

    // Align longest horizontal axis forward along -Z (headlight pointing down the road!)
    let rotY = Math.PI; // flip default Blender +Z export to -Z forward travel
    if (rawSize.x > rawSize.z) {
      rotY = Math.PI / 2;
    }
    clone.rotation.y = rotY;
    clone.updateMatrixWorld(true);

    const rotBox = new THREE.Box3().setFromObject(clone);
    const rotSize = rotBox.getSize(new THREE.Vector3());
    const maxLen = Math.max(rotSize.x, rotSize.z, 0.001);
    const scale = 2.15 / maxLen;
    clone.scale.setScalar(scale);
    clone.updateMatrixWorld(true);

    // Center X/Z at 0 and ground bottom of tires strictly at y = 0.02 (top of asphalt!)
    const finalBox = new THREE.Box3().setFromObject(clone);
    const center = finalBox.getCenter(new THREE.Vector3());
    clone.position.x -= center.x;
    clone.position.z -= center.z;
    clone.position.y -= finalBox.min.y - 0.02;

    let meshCount = 0;
    clone.traverse((child) => {
      if (child.isMesh) {
        meshCount += 1;
        child.castShadow = true;
        child.receiveShadow = true;
        child.frustumCulled = false; // prevent disappearing at close camera angles!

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
    console.log(
      `[Motorcycle] Loaded ${bike.file} | meshes=${meshCount} | rawSize=(${rawSize.x.toFixed(2)}, ${rawSize.y.toFixed(2)}, ${rawSize.z.toFixed(2)}) | scale=${scale.toFixed(3)} | rotY=${rotY.toFixed(2)}`
    );
    return outer;
  }, [gltf, bike]);

  useFrame((state) => {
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
  });

  return (
    <group ref={rigRef} name="player_motorcycle">
      <primitive object={preparedGroup} />
    </group>
  );
}

export function Motorcycle() {
  const selectedBikeId = useGameStore((s) => s.selectedBikeId);
  const bike = BIKES.find((b) => b.id === selectedBikeId) || BIKES[0];

  return (
    <BikeErrorBoundary key={bike.id} file={bike.file}>
      <React.Suspense fallback={null}>
        <LoadedMotorcycle bike={bike} />
      </React.Suspense>
    </BikeErrorBoundary>
  );
}
