import React, { useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BIKES, useGameStore } from '../store/useGameStore';

// ErrorBoundary with NO fake primitive fallback — shows exact error & path if a GLB fails!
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

  // Fuel tank / body fairings -> glossy crimson red (or bike's signature color) clearcoat paint!
  if (n.includes('tank') || n.includes('fairing') || n.includes('panel') || n.includes('cowl') || n.includes('fender') || n.includes('shroud') || n.includes('body')) {
    return new THREE.MeshPhysicalMaterial({
      color: bikeTankHex,
      metalness: 0.45,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      reflectivity: 1.0,
    });
  }

  // Tires & handlebar grips -> dark matte rubber
  if (n.includes('tire') || n.includes('tyre') || n.includes('rubber') || n.includes('grip') || n.includes('boot')) {
    return new THREE.MeshStandardMaterial({
      color: '#18181b',
      metalness: 0.0,
      roughness: 0.88,
    });
  }

  // Seat -> rich brown leather
  if (n.includes('seat') || n.includes('saddle') || n.includes('leather')) {
    return new THREE.MeshStandardMaterial({
      color: '#5c3a21',
      metalness: 0.0,
      roughness: 0.72,
    });
  }

  // Exhaust, rims, forks, handlebars, mirrors, fuel cap, bezels -> polished chrome
  if (
    n.includes('exhaust') || n.includes('pipe') || n.includes('muffler') ||
    n.includes('chrome') || n.includes('rim') || n.includes('spoke') ||
    n.includes('fork') || n.includes('bar') || n.includes('handle') ||
    n.includes('mirror') || n.includes('cap') || n.includes('bezel') ||
    n.includes('lever') || n.includes('disc') || n.includes('shock')
  ) {
    return new THREE.MeshStandardMaterial({
      color: '#e5e7eb',
      metalness: 0.95,
      roughness: 0.12,
    });
  }

  // Headlight lens
  if (n.includes('glass') || n.includes('lens') || n.includes('windscreen') || n.includes('visor')) {
    return new THREE.MeshPhysicalMaterial({
      color: '#e8f4fc',
      transparent: true,
      opacity: 0.45,
      roughness: 0.06,
      metalness: 0.1,
    });
  }

  // Engine block, cooling fins, chassis, frame -> dark brushed metal
  return new THREE.MeshStandardMaterial({
    color: '#3f3f46',
    metalness: 0.72,
    roughness: 0.35,
  });
}

function LoadedMotorcycle({ bike }) {
  const gltf = useGLTF(bike.file);
  const rigRef = useRef();

  const preparedScene = useMemo(() => {
    const clone = gltf.scene.clone(true);
    console.log(`[Assets] Loaded motorcycle GLB: ${bike.file}`);

    // Compute raw bounding box to orient longest horizontal axis along -Z (forward)
    const rawBox = new THREE.Box3().setFromObject(clone);
    const rawSize = rawBox.getSize(new THREE.Vector3());

    // If Blender exported the bike sideways (X > Z), rotate 90 deg so front faces -Z
    let rotOffsetY = 0;
    if (rawSize.x > rawSize.z) {
      rotOffsetY = Math.PI / 2;
      clone.rotation.y = rotOffsetY;
      clone.updateMatrixWorld(true);
    }

    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const maxHoriz = Math.max(size.x, size.z, 0.001);
    const targetLen = 2.1; // realistic motorcycle length (meters)
    const scale = targetLen / maxHoriz;
    clone.scale.setScalar(scale);
    clone.updateMatrixWorld(true);

    // Recalculate box after scaling to center X/Z and ground tires strictly at y = 0
    const scaledBox = new THREE.Box3().setFromObject(clone);
    const center = scaledBox.getCenter(new THREE.Vector3());
    clone.position.x -= center.x;
    clone.position.z -= center.z;
    clone.position.y -= scaledBox.min.y;

    // Auto-upgrade PBR materials + enable crisp shadows on every mesh
    let meshCount = 0;
    clone.traverse((child) => {
      if (child.isMesh) {
        meshCount += 1;
        child.castShadow = true;
        child.receiveShadow = true;
        const mat = child.material;
        const hasTexture = mat && (mat.map || mat.normalMap || mat.roughnessMap);
        if (!hasTexture) {
          child.material = createAutoPBRMaterial(child.name, bike.tankHex);
        } else if (mat.isMeshStandardMaterial) {
          mat.envMapIntensity = 1.15;
          mat.needsUpdate = true;
        }
      }
    });

    console.log(
      `[Motorcycle] Ready: ${bike.label} | meshes=${meshCount} | scale=${scale.toFixed(3)} | rotY=${rotOffsetY.toFixed(2)}`
    );
    return clone;
  }, [gltf, bike]);

  // Apply live position, yaw, riding lean, engine vib & parked kickstand tilt from Zustand
  useFrame((state) => {
    if (!rigRef.current) return;
    const s = useGameStore.getState();
    const [bx, by, bz] = s.bikeTransform.position;
    const t = state.clock.elapsedTime;
    const vib = s.mode === 'ON_BIKE' ? (0.001 + (s.rpm / 8500) * 0.0025) * (s.speed > 1 ? 1 : 0.4) : 0;

    rigRef.current.position.set(bx, by + Math.sin(t * 32) * vib, bz);
    rigRef.current.rotation.order = 'YXZ';
    rigRef.current.rotation.y = s.bikeTransform.rotationY;
    // Subtle parked kickstand lean when ON_FOOT; dynamic cornering lean when ON_BIKE
    rigRef.current.rotation.z = s.mode === 'ON_FOOT' ? 0.095 : s.lean;
    rigRef.current.rotation.x = s.mode === 'ON_BIKE' ? s.pitch + Math.sin(t * 7.2) * 0.003 * (s.speed / 160) : 0;
  });

  return (
    <group ref={rigRef} name="player_motorcycle">
      <primitive object={preparedScene} />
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
