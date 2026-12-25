import React, { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ENVIRONMENTS, GRAPHICS_PRESETS, useGameStore } from '../store/useGameStore';

// Crisp high-res procedural two-lane Ladakh asphalt PBR texture (guaranteed zero 404!)
function createAsphaltTextures(anisotropy = 6) {
  const size = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d');

  ctx.fillStyle = '#33373c';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 6000; i++) {
    const v = 38 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgba(${v},${v},${v},0.36)`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }
  // White shoulder edge lines
  ctx.fillStyle = 'rgba(244,246,248,0.9)';
  ctx.fillRect(20, 0, 14, size);
  ctx.fillRect(size - 34, 0, 14, size);
  // Dashed yellow centerline
  ctx.fillStyle = 'rgba(240,194,72,0.92)';
  ctx.fillRect(size / 2 - 7, 28, 14, 185);
  ctx.fillRect(size / 2 - 7, 290, 14, 185);

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 95);
  map.anisotropy = anisotropy;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = 256;
  rCanvas.height = 256;
  const rctx = rCanvas.getContext('2d');
  rctx.fillStyle = '#bdbdbd';
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const g = 140 + Math.floor(Math.random() * 85);
    rctx.fillStyle = `rgb(${g},${g},${g})`;
    rctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
  }
  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1, 95);

  return { map, roughnessMap };
}

class EnvErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function GroundedEnvGLB({ file, label }) {
  const gltf = useGLTF(file);

  const prepared = useMemo(() => {
    const clone = gltf.scene.clone(true);
    console.log(`[Assets] Loaded environment GLB: ${file} (${label})`);
    // Place exported scenic mountain GLB slightly offset so our crisp central road & lake stay unobstructed
    const box = new THREE.Box3().setFromObject(clone);
    const center = box.getCenter(new THREE.Vector3());
    clone.position.x -= center.x - 140;
    clone.position.z -= center.z + 180;
    clone.position.y -= box.min.y + 4;
    clone.traverse((obj) => {
      if (obj.isMesh) {
        obj.receiveShadow = true;
        obj.castShadow = false;
        if (obj.material && obj.material.isMeshStandardMaterial) {
          obj.material.envMapIntensity = 0.6;
        }
      }
    });
    return clone;
  }, [gltf, file, label]);

  return <primitive object={prepared} />;
}

export function EnvironmentWorld() {
  const selectedEnvId = useGameStore((s) => s.selectedEnvId);
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const preset = GRAPHICS_PRESETS[graphicsQuality] || GRAPHICS_PRESETS.high;
  const envCfg = ENVIRONMENTS.find((e) => e.id === selectedEnvId) || ENVIRONMENTS[0];
  const waterRef = useRef();
  const guardRef = useRef();

  const { map: roadMap, roughnessMap: roadRough } = useMemo(
    () => createAsphaltTextures(preset.anisotropy || 6),
    [preset.anisotropy]
  );

  // Subtle turquoise lake wave shimmer
  useFrame((state) => {
    if (waterRef.current) {
      waterRef.current.position.y = -0.85 + Math.sin(state.clock.elapsedTime * 0.7) * 0.06;
    }
  });

  // Arid Ladakh valley terrain (keeps central highway corridor flat at y = -0.04, rises steeply on RIGHT, drops to lake on LEFT)
  const terrainGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1200, 1200, 80, 80);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const cols = [];
    const cSand = new THREE.Color('#bc9b72');
    const cOchre = new THREE.Color('#8e6e4d');
    const cRock = new THREE.Color('#6a533c');
    const cSnow = new THREE.Color('#eef3f7');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      let y = -0.04;

      if (x > 16) {
        // Right side: dramatic jagged brown/tan Ladakh mountain slopes!
        const d = x - 16;
        const jag = Math.abs(Math.sin(z * 0.025 + x * 0.015)) * 18 + Math.cos(z * 0.011) * 14;
        y = -0.04 + Math.pow(d / 120, 1.32) * (95 + jag);
      } else if (x < -16) {
        // Left side: gently drop down below turquoise Pangong lake surface!
        const d = -16 - x;
        y = -0.04 - Math.min(8, d * 0.14);
      } else {
        // Central highway & pull-off corridor stays flat & clean
        y = -0.04;
      }
      pos.setY(i, y);

      if (y > 68) tmp.copy(cRock).lerp(cSnow, Math.min(1, (y - 68) / 28));
      else if (y > 16) tmp.copy(cOchre).lerp(cRock, Math.min(1, (y - 16) / 48));
      else tmp.copy(cSand).lerp(cOchre, Math.min(1, Math.max(0, y / 16)));
      cols.push(tmp.r, tmp.g, tmp.b);
    }

    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Concrete stone guardrail blocks along LEFT cliff edge overlooking the turquoise lake
  const guardCount = 120;
  useEffect(() => {
    if (!guardRef.current) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < guardCount; i++) {
      const z = 120 - i * 5.2;
      // Leave clean pull-off opening at Pangong View Dhaba (-68..-40)
      if (z < -40 && z > -70) {
        dummy.position.set(-5.2, -10, z);
      } else {
        dummy.position.set(-4.8, 0.36, z);
      }
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      guardRef.current.setMatrixAt(i, dummy.matrix);
    }
    guardRef.current.instanceMatrix.needsUpdate = true;
  }, []);

  // Distant snow-capped Himalayan mountain silhouettes framing the horizon across the lake
  const peaks = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = 460 + (i % 3) * 55;
      const h = 115 + ((i * 37) % 85);
      arr.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, h, w: 145 + (i % 4) * 28, ry: a });
    }
    return arr;
  }, []);

  useEffect(() => {
    return () => {
      roadMap.dispose();
      roadRough.dispose();
      terrainGeo.dispose();
    };
  }, [roadMap, roadRough, terrainGeo]);

  return (
    <group>
      {/* Always-Visible Two-Lane Asphalt Highway sitting cleanly at y = 0.02 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, -180]} receiveShadow>
        <planeGeometry args={[9.0, 920]} />
        <meshStandardMaterial
          map={roadMap}
          roughnessMap={roadRough}
          roughness={0.82}
          metalness={0.04}
        />
      </mesh>

      {/* Sandy / Gravel Road Shoulders */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0, -180]} receiveShadow>
        <planeGeometry args={[14.5, 920]} />
        <meshStandardMaterial color="#a98e6a" roughness={0.96} metalness={0.02} />
      </mesh>

      {/* Low Concrete / Stone Guardrail Blocks along Left Cliff Edge */}
      <instancedMesh ref={guardRef} args={[null, null, guardCount]} castShadow={preset.shadows} receiveShadow>
        <boxGeometry args={[0.42, 0.72, 1.9]} />
        <meshStandardMaterial color="#d1cfc8" roughness={0.88} />
      </instancedMesh>

      {/* Turquoise Pangong-Style Alpine Lake (ALWAYS clearly visible on the LEFT side!) */}
      <mesh ref={waterRef} rotation={[-Math.PI / 2, 0, 0]} position={[-250, -0.85, -180]} receiveShadow>
        <planeGeometry args={[490, 1200]} />
        <meshPhysicalMaterial
          color="#1394b5"
          roughness={0.14}
          metalness={0.22}
          clearcoat={preset.waterClearcoat}
          clearcoatRoughness={0.16}
        />
      </mesh>

      {/* Arid Brown/Tan Ladakh Mountain Terrain */}
      <mesh geometry={terrainGeo} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.96} metalness={0.02} />
      </mesh>

      {/* Far Horizon Snow-Capped Peaks */}
      {peaks.map((pk, idx) => (
        <group key={idx} position={[pk.x, -4, pk.z]} rotation={[0, pk.ry, 0]}>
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

      {/* Real Exported Ladakh Environment GLB placed in the background ridge */}
      <EnvErrorBoundary>
        <React.Suspense fallback={null}>
          <GroundedEnvGLB file={envCfg.envFile} label={`${envCfg.label} Terrain`} />
        </React.Suspense>
      </EnvErrorBoundary>
    </group>
  );
}
