import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GRAPHICS_PRESETS, useGameStore } from '../store/useGameStore';

// Single lightweight animated V-wing mountain bird
function Bird({ data, bodyMat }) {
  const rootRef = useRef();
  const leftWingRef = useRef();
  const rightWingRef = useRef();

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const angle = data.phase + t * data.speed;
    if (rootRef.current) {
      const x = data.cx + Math.cos(angle) * data.radius;
      const z = data.cz + Math.sin(angle) * data.radius;
      const y = data.alt + Math.sin(t * 0.9 + data.phase) * 2.2;
      rootRef.current.position.set(x, y, z);
      rootRef.current.rotation.y = -angle;
      rootRef.current.rotation.z = 0.22; // gentle banking inside circle
    }
    const flap = Math.sin(t * data.flapFreq + data.phase * 3) * 0.55;
    if (leftWingRef.current) leftWingRef.current.rotation.z = flap;
    if (rightWingRef.current) rightWingRef.current.rotation.z = -flap;
  });

  return (
    <group ref={rootRef} scale={data.scale}>
      <mesh material={bodyMat} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.09, 0.55, 4]} />
      </mesh>
      <group ref={leftWingRef} position={[-0.04, 0, 0]}>
        <mesh material={bodyMat} position={[-0.42, 0, 0.04]} rotation={[0, 0.14, 0]}>
          <boxGeometry args={[0.85, 0.025, 0.22]} />
        </mesh>
      </group>
      <group ref={rightWingRef} position={[0.04, 0, 0]}>
        <mesh material={bodyMat} position={[0.42, 0, 0.04]} rotation={[0, -0.14, 0]}>
          <boxGeometry args={[0.85, 0.025, 0.22]} />
        </mesh>
      </group>
    </group>
  );
}

export function Birds() {
  const quality = useGameStore((s) => s.graphicsQuality);
  const birdCount = GRAPHICS_PRESETS[quality]?.birds ?? 18;

  const bodyMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#1f2937', side: THREE.DoubleSide }),
    []
  );

  // Deterministic circling flocks above lake, ridges & chai tapri
  const flockData = useMemo(() => {
    const centers = [
      { cx: -55, cz: -40, alt: 28, rBase: 36 },
      { cx: 18, cz: -120, alt: 46, rBase: 52 },
      { cx: -115, cz: -110, alt: 34, rBase: 64 },
      { cx: 45, cz: -25, alt: 38, rBase: 44 },
    ];
    const list = [];
    for (let i = 0; i < 28; i++) {
      const c = centers[i % centers.length];
      list.push({
        id: i,
        cx: c.cx + Math.sin(i * 2.1) * 18,
        cz: c.cz + Math.cos(i * 1.7) * 18,
        alt: c.alt + (i % 5) * 3.8,
        radius: c.rBase + (i % 6) * 8,
        speed: 0.14 + (i % 5) * 0.028,
        flapFreq: 5.5 + (i % 4) * 1.3,
        phase: (i / 28) * Math.PI * 2,
        scale: 0.85 + (i % 3) * 0.28,
      });
    }
    return list;
  }, []);

  return (
    <group name="mountain_birds">
      {flockData.slice(0, birdCount).map((d) => (
        <Bird key={d.id} data={d} bodyMat={bodyMat} />
      ))}
    </group>
  );
}
