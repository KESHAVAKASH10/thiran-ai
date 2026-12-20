import { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import type { LandmarkFrame } from '@thiran/contracts';
import { SKELETON_EDGES } from './sampleData';

interface Viewer3DStageProps {
  frame: LandmarkFrame;
  highlightedJoints?: string[];
}

export function detectWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

function Skeleton3DMesh({ frame, highlightedJoints = [] }: Viewer3DStageProps) {
  const pointsMap = useMemo(() => {
    const map = new Map<string, [number, number, number]>();
    for (const pt of frame.landmarks) {
      // Map normalized 0..1 coordinates into centered 3D space
      const x = (pt.x - 0.5) * 2.4;
      const y = (0.5 - pt.y) * 2.4;
      const z = (pt.z ?? 0) * 1.5;
      map.set(pt.name, [x, y, z]);
    }
    return map;
  }, [frame]);

  return (
    <group>
      {frame.landmarks.map((pt) => {
        const pos = pointsMap.get(pt.name);
        if (!pos) return null;
        const isHighlighted = highlightedJoints.includes(pt.name);
        return (
          <mesh key={pt.name} position={pos}>
            <sphereGeometry args={[isHighlighted ? 0.065 : 0.045, 16, 16]} />
            <meshStandardMaterial color={isHighlighted ? '#C6F36C' : '#E2E8F0'} />
          </mesh>
        );
      })}
      {SKELETON_EDGES.map(([a, b]) => {
        const pA = pointsMap.get(a);
        const pB = pointsMap.get(b);
        if (!pA || !pB) return null;
        const mid: [number, number, number] = [
          (pA[0] + pB[0]) / 2,
          (pA[1] + pB[1]) / 2,
          (pA[2] + pB[2]) / 2,
        ];
        const dx = pB[0] - pA[0];
        const dy = pB[1] - pA[1];
        const dz = pB[2] - pA[2];
        const len = Math.hypot(dx, dy, dz) || 0.001;
        return (
          <mesh
            key={`${a}-${b}`}
            position={mid}
            scale={[0.025, len, 0.025]}
            rotation={[Math.atan2(dz, dy), 0, -Math.atan2(dx, Math.hypot(dy, dz))]}
          >
            <cylinderGeometry args={[1, 1, 1, 8]} />
            <meshStandardMaterial color="#94A3B8" />
          </mesh>
        );
      })}
    </group>
  );
}

export default function Viewer3DStage({ frame, highlightedJoints }: Viewer3DStageProps) {
  return (
    <div className="relative h-72 w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[#070D19]">
      <Canvas camera={{ position: [0, 0.1, 2.8], fov: 45 }}>
        <ambientLight intensity={0.85} />
        <directionalLight position={[2, 3, 2]} intensity={1.1} />
        <gridHelper args={[4, 12, '#2D4168', '#1A2947']} position={[0, -0.95, 0]} />
        <Skeleton3DMesh frame={frame} highlightedJoints={highlightedJoints} />
      </Canvas>
    </div>
  );
}
