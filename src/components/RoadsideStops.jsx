import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

function makeSignTexture(title, subtitle, bgColor, borderColor, textColor = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = textColor;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 62);
  ctx.fillStyle = borderColor;
  ctx.font = 'bold 23px system-ui, sans-serif';
  ctx.fillText(subtitle, 256, 112);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Rising steam particles above chai kettle
function KettleSteam({ position }) {
  const ref = useRef();
  const count = 18;
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 0.14;
      pos[i * 3 + 1] = (i / count) * 1.1;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 0.14;
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useEffect(() => () => geo.dispose(), [geo]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const arr = geo.attributes.position.array;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      arr[i * 3 + 1] += dt * (0.48 + (i % 3) * 0.12);
      arr[i * 3] += Math.sin(t * 2 + i) * dt * 0.08;
      if (arr[i * 3 + 1] > 1.2) {
        arr[i * 3] = (Math.random() - 0.5) * 0.1;
        arr[i * 3 + 1] = 0.02;
        arr[i * 3 + 2] = (Math.random() - 0.5) * 0.1;
      }
    }
    geo.attributes.position.needsUpdate = true;
  });

  return (
    <points ref={ref} position={position} geometry={geo}>
      <pointsMaterial color="#f8fafc" size={0.14} transparent opacity={0.48} depthWrite={false} />
    </points>
  );
}

// Fluttering Tibetan prayer flag string (lung ta)
function PrayerFlags({ start, end, count = 14 }) {
  const flagRefs = useRef([]);
  const colors = ['#2563eb', '#f8fafc', '#dc2626', '#16a34a', '#eab308'];

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    for (let i = 0; i < flagRefs.current.length; i++) {
      const m = flagRefs.current[i];
      if (m) m.rotation.x = Math.sin(t * 4.5 + i * 0.6) * 0.35;
    }
  });

  const items = useMemo(() => {
    const arr = [];
    for (let i = 0; i < count; i++) {
      const f = (i + 0.5) / count;
      arr.push({
        x: THREE.MathUtils.lerp(start[0], end[0], f),
        y: THREE.MathUtils.lerp(start[1], end[1], f) - Math.sin(f * Math.PI) * 0.72,
        z: THREE.MathUtils.lerp(start[2], end[2], f),
        color: colors[i % colors.length],
      });
    }
    return arr;
  }, [start, end, count]);

  return (
    <group>
      {items.map((it, idx) => (
        <mesh
          key={idx}
          ref={(el) => (flagRefs.current[idx] = el)}
          position={[it.x, it.y, it.z]}
        >
          <planeGeometry args={[0.42, 0.52]} />
          <meshBasicMaterial color={it.color} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

export function RoadsideStops() {
  const chaiSign = useMemo(
    () => makeSignTexture('LADAKH CHAI TAPRI', 'HOT CHAI • MAGGI • REST', '#14532d', '#fde047'),
    []
  );
  const dhabaSign = useMemo(
    () => makeSignTexture('PANGONG VIEW DHABA', 'MOMO • MAGGI • CHAI', '#7f1d1d', '#fef08a'),
    []
  );

  useEffect(() => {
    return () => {
      chaiSign.dispose();
      dhabaSign.dispose();
    };
  }, [chaiSign, dhabaSign]);

  // Shared optimized materials
  const woodMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#785636', roughness: 0.92 }), []);
  const stoneMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#8f8474', roughness: 0.95 }), []);
  const gravelMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#a89070', roughness: 0.96 }), []);
  const tinMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.55, roughness: 0.55 }), []);
  const tarpMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.72 }), []);
  const bulbMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffe599' }), []);

  return (
    <group name="ladakh_roadside_stops">
      {/* 1. LADAKH CHAI TAPRI (Right shoulder pull-off right beside asphalt!) */}
      <group position={[9.4, 0.0, -24]} rotation={[0, -Math.PI / 2, 0]}>
        {/* Gravel pull-off apron */}
        <mesh material={gravelMat} position={[0, -0.02, 2.2]} receiveShadow>
          <boxGeometry args={[12, 0.08, 9]} />
        </mesh>
        {/* Timber deck */}
        <mesh material={woodMat} position={[0, 0.08, 0]} receiveShadow>
          <boxGeometry args={[6.4, 0.16, 4.4]} />
        </mesh>
        {/* Back wall & tin roof */}
        <mesh material={woodMat} position={[0, 1.45, -1.55]} castShadow receiveShadow>
          <boxGeometry args={[6.0, 2.6, 0.35]} />
        </mesh>
        <mesh material={tinMat} position={[0, 2.95, 0.1]} rotation={[0.14, 0, 0]} castShadow>
          <boxGeometry args={[6.8, 0.14, 4.8]} />
        </mesh>
        {/* Colorful blue tarp awning */}
        <mesh material={tarpMat} position={[0, 2.45, 2.55]} rotation={[0.28, 0, 0]} castShadow>
          <boxGeometry args={[6.2, 0.08, 2.2]} />
        </mesh>
        {/* Support poles */}
        {[-2.8, 2.8].map((px) => (
          <mesh key={px} material={woodMat} position={[px, 1.35, 1.9]} castShadow>
            <cylinderGeometry args={[0.08, 0.09, 2.7, 6]} />
          </mesh>
        ))}
        {/* Serving counter & steaming chai kettle */}
        <mesh material={woodMat} position={[0, 0.65, 0.35]} castShadow receiveShadow>
          <boxGeometry args={[4.4, 0.98, 0.9]} />
        </mesh>
        <mesh position={[-0.9, 1.32, 0.35]} castShadow>
          <sphereGeometry args={[0.22, 12, 10]} />
          <meshStandardMaterial color="#d4dce3" metalness={0.85} roughness={0.25} />
        </mesh>
        <KettleSteam position={[-0.9, 1.56, 0.35]} />
        {/* Rustic stools */}
        {[-1.5, 0, 1.5].map((sx) => (
          <mesh key={sx} material={woodMat} position={[sx, 0.36, 1.55]} castShadow>
            <boxGeometry args={[0.52, 0.56, 0.52]} />
          </mesh>
        ))}
        {/* Warm hanging bulbs */}
        {[-1.8, 0, 1.8].map((bx) => (
          <mesh key={bx} material={bulbMat} position={[bx, 2.38, 1.4]}>
            <sphereGeometry args={[0.11, 8, 8]} />
          </mesh>
        ))}
        {/* Signboard */}
        <mesh position={[0, 3.65, 1.65]}>
          <planeGeometry args={[5.4, 1.6]} />
          <meshBasicMaterial map={chaiSign} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* 2. PANGONG VIEW DHABA (Left pull-off overlooking the turquoise lake!) */}
      <group position={[-10.2, 0.0, -54]} rotation={[0, Math.PI / 2, 0]}>
        <mesh material={gravelMat} position={[0, -0.02, 2.5]} receiveShadow>
          <boxGeometry args={[18, 0.08, 12]} />
        </mesh>
        {/* Stone building */}
        <mesh material={stoneMat} position={[0, 1.85, -2.2]} castShadow receiveShadow>
          <boxGeometry args={[10.5, 3.7, 5.2]} />
        </mesh>
        {/* Corrugated tin roof */}
        <mesh position={[0, 3.9, -1.6]} rotation={[0.1, 0, 0]} castShadow>
          <boxGeometry args={[11.4, 0.22, 6.8]} />
          <meshStandardMaterial color="#991b1b" roughness={0.68} />
        </mesh>
        {/* Outdoor wooden tables & benches facing lake view */}
        {[-3.2, 0, 3.2].map((tx) => (
          <group key={tx} position={[tx, 0, 3.2]}>
            <mesh material={woodMat} position={[0, 0.72, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.65, 0.1, 1.25]} />
            </mesh>
            <mesh material={woodMat} position={[0, 0.36, 0]} castShadow>
              <boxGeometry args={[0.3, 0.7, 0.3]} />
            </mesh>
            <mesh material={woodMat} position={[0, 0.42, 1.0]} castShadow>
              <boxGeometry args={[1.55, 0.08, 0.42]} />
            </mesh>
            <mesh material={woodMat} position={[0, 0.42, -1.0]} castShadow>
              <boxGeometry args={[1.55, 0.08, 0.42]} />
            </mesh>
          </group>
        ))}
        {/* Prayer Flag Poles & Fluttering Strings */}
        <mesh material={woodMat} position={[-6.2, 2.6, 4.4]} castShadow>
          <cylinderGeometry args={[0.09, 0.11, 5.2, 6]} />
        </mesh>
        <mesh material={woodMat} position={[6.2, 2.6, 4.4]} castShadow>
          <cylinderGeometry args={[0.09, 0.11, 5.2, 6]} />
        </mesh>
        <PrayerFlags start={[-6.1, 4.9, 4.4]} end={[6.1, 4.9, 4.4]} count={16} />
        {/* Warm string bulbs along awning */}
        {[-4, -2, 0, 2, 4].map((bx) => (
          <mesh key={bx} material={bulbMat} position={[bx, 3.45, 0.9]}>
            <sphereGeometry args={[0.12, 8, 8]} />
          </mesh>
        ))}
        {/* Signboard */}
        <mesh position={[0, 4.75, 0.85]}>
          <planeGeometry args={[7.4, 2.0]} />
          <meshBasicMaterial map={dhabaSign} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}
