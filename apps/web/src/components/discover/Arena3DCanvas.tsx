import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export type ArenaZoneId = 'court' | 'field' | 'track';

export interface Arena3DCanvasProps {
  selectedZone: ArenaZoneId;
  onSelectZone: (zone: ArenaZoneId) => void;
  zoneCounts: Record<ArenaZoneId, number>;
  zoneLabels: Record<ArenaZoneId, string>;
}

interface ZoneGeometryConfig {
  id: ArenaZoneId;
  position: [number, number, number];
  size: [number, number, number];
  baseColor: string;
  activeColor: string;
  accentLineColor: string;
}

const ZONE_CONFIGS: ZoneGeometryConfig[] = [
  {
    id: 'court',
    position: [-2.1, 0.08, -0.35],
    size: [2.2, 0.16, 2.3],
    baseColor: '#164E3F',
    activeColor: '#2E7D63',
    accentLineColor: '#A8E6BC',
  },
  {
    id: 'field',
    position: [1.35, 0.08, -0.35],
    size: [3.2, 0.16, 2.3],
    baseColor: '#1B5E3A',
    activeColor: '#2E8B57',
    accentLineColor: '#A8E6BC',
  },
  {
    id: 'track',
    position: [-0.25, 0.06, 1.55],
    size: [6.4, 0.12, 1.05],
    baseColor: '#7C2D12',
    activeColor: '#B4451E',
    accentLineColor: '#FDBA74',
  },
];

function ArenaOrbitRig({ selectedZone }: { selectedZone: ArenaZoneId }) {
  const { camera, gl, invalidate } = useThree();
  const controlsRef = useRef<OrbitControls | null>(null);

  useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    // Never hijack page wheel scrolling on Discover
    controls.enableZoom = false;
    controls.maxPolarAngle = Math.PI / 2.2;
    controls.minPolarAngle = Math.PI / 6;
    controls.target.set(0, 0, 0.2);
    controls.update();

    const handleChange = () => invalidate();
    controls.addEventListener('change', handleChange);
    controlsRef.current = controls;

    return () => {
      controls.removeEventListener('change', handleChange);
      controls.dispose();
      controlsRef.current = null;
    };
  }, [camera, gl, invalidate]);

  useEffect(() => {
    invalidate();
  }, [selectedZone, invalidate]);

  return null;
}

function ArenaZonesScene({
  selectedZone,
  onSelectZone,
  zoneCounts,
}: Pick<Arena3DCanvasProps, 'selectedZone' | 'onSelectZone' | 'zoneCounts'>) {
  const { invalidate } = useThree();

  const floorResources = useMemo(() => {
    const baseGeo = new THREE.BoxGeometry(1, 1, 1);
    const borderGeo = new THREE.EdgesGeometry(baseGeo);
    const borderDefaultMat = new THREE.LineBasicMaterial({ color: '#2F6857' });
    const borderSelectedMat = new THREE.LineBasicMaterial({ color: '#A8E6BC' });
    return { baseGeo, borderGeo, borderDefaultMat, borderSelectedMat };
  }, []);

  useEffect(() => {
    return () => {
      floorResources.baseGeo.dispose();
      floorResources.borderGeo.dispose();
      floorResources.borderDefaultMat.dispose();
      floorResources.borderSelectedMat.dispose();
    };
  }, [floorResources]);

  useEffect(() => {
    invalidate();
  }, [selectedZone, zoneCounts, invalidate]);

  return (
    <group>
      {ZONE_CONFIGS.map((zone) => {
        const isSelected = selectedZone === zone.id;
        const count = zoneCounts[zone.id];
        const yOffset = isSelected ? zone.position[1] + 0.08 : zone.position[1];

        return (
          <group
            key={zone.id}
            position={[zone.position[0], yOffset, zone.position[2]]}
            onClick={(event) => {
              event.stopPropagation();
              onSelectZone(zone.id);
            }}
          >
            <mesh scale={zone.size} geometry={floorResources.baseGeo}>
              <meshStandardMaterial
                color={isSelected ? zone.activeColor : zone.baseColor}
                roughness={0.55}
                metalness={0.08}
                emissive={isSelected ? zone.accentLineColor : '#000000'}
                emissiveIntensity={isSelected ? 0.18 : 0}
              />
            </mesh>
            <lineSegments
              scale={[zone.size[0] + 0.03, zone.size[1] + 0.02, zone.size[2] + 0.03]}
              geometry={floorResources.borderGeo}
              material={isSelected ? floorResources.borderSelectedMat : floorResources.borderDefaultMat}
            />
            {/* Count marker pillar scaled subtly by available sports */}
            <mesh position={[0, zone.size[1] / 2 + 0.14, 0]}>
              <cylinderGeometry args={[0.14, 0.14, 0.12 + Math.min(count, 6) * 0.05, 16]} />
              <meshStandardMaterial
                color={isSelected ? '#A8E6BC' : count > 0 ? '#E2E8F0' : '#475569'}
                roughness={0.35}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export default function Arena3DCanvas({
  selectedZone,
  onSelectZone,
  zoneCounts,
  zoneLabels,
}: Arena3DCanvasProps) {
  return (
    <div className="space-y-2">
      <div className="relative h-72 w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[#071A15]">
        <Canvas
          frameloop="demand"
          dpr={[1, 1.5]}
          camera={{ position: [0, 4.8, 5.2], fov: 44 }}
        >
          <ambientLight intensity={0.9} />
          <directionalLight position={[4, 7, 5]} intensity={1.1} />
          <gridHelper args={[10, 20, '#2F6857', '#14382E']} position={[0, 0, 0.2]} />
          <ArenaOrbitRig selectedZone={selectedZone} />
          <ArenaZonesScene
            selectedZone={selectedZone}
            onSelectZone={onSelectZone}
            zoneCounts={zoneCounts}
          />
        </Canvas>

        {/* Accessible 3D zone overlay legend */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
          {(['court', 'field', 'track'] as const).map((zoneId) => {
            const isSelected = selectedZone === zoneId;
            return (
              <span
                key={zoneId}
                className={
                  isSelected
                    ? 'rounded-full bg-[var(--accent)] px-2.5 py-1 text-[11px] font-bold text-[var(--on-accent)] shadow-xs'
                    : 'rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-semibold text-white/90'
                }
              >
                {zoneLabels[zoneId]} · {zoneCounts[zoneId]}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

