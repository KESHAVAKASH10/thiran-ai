import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { plannerPointToThree, type SpacePlannerState } from '@/lib/spacePlanner';

export interface SpacePlanner3DCanvasProps {
  state: SpacePlannerState;
  hasOverlap: boolean;
  overlappingObstacleIds: string[];
  cameraInsideActivityArea: boolean;
}

function PlannerCameraRig({
  roomMaxDim,
  stateVersionKey,
}: {
  roomMaxDim: number;
  stateVersionKey: string;
}) {
  const { camera, gl, invalidate } = useThree();
  const controlsRef = useRef<OrbitControls | null>(null);

  useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    // Prevent orbit controls from capturing page wheel scrolling
    controls.enableZoom = false;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.minPolarAngle = 0.25;
    controls.target.set(0, 0, 0);
    const onChange = () => invalidate();
    controls.addEventListener('change', onChange);
    controlsRef.current = controls;

    return () => {
      controls.removeEventListener('change', onChange);
      controls.dispose();
      controlsRef.current = null;
    };
  }, [camera, gl, invalidate]);

  useEffect(() => {
    const dist = Math.max(4.5, roomMaxDim * 1.15);
    camera.position.set(0, dist * 0.72, dist * 0.85);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
    invalidate();
  }, [roomMaxDim, camera, invalidate]);

  useEffect(() => {
    invalidate();
  }, [stateVersionKey, invalidate]);

  return null;
}

function RoomPerimeterOutline({ widthM, lengthM }: { widthM: number; lengthM: number }) {
  const lineObject = useMemo(() => {
    const hw = widthM / 2;
    const hl = lengthM / 2;
    const pts = [
      new THREE.Vector3(-hw, 0.015, -hl),
      new THREE.Vector3(hw, 0.015, -hl),
      new THREE.Vector3(hw, 0.015, hl),
      new THREE.Vector3(-hw, 0.015, hl),
    ];
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: '#94A3B8' });
    return new THREE.LineLoop(geo, mat);
  }, [widthM, lengthM]);

  useEffect(() => {
    return () => {
      lineObject.geometry.dispose();
      (lineObject.material as THREE.Material).dispose();
    };
  }, [lineObject]);

  return <primitive object={lineObject} />;
}

function CameraFovWedge({
  fovDeg,
  rangeM,
  hasWarning,
}: {
  fovDeg: number;
  rangeM: number;
  hasWarning: boolean;
}) {
  const wedgeGeo = useMemo(() => {
    const halfAngle = ((fovDeg / 2) * Math.PI) / 180;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    // Shape is in XY plane; rotated -PI/2 around X so +X stays +X and +Y becomes -Z.
    // A symmetric wedge around +X works identically in +/-Y.
    const xEnd = rangeM;
    const ySpan = Math.tan(halfAngle) * rangeM;
    shape.lineTo(xEnd, ySpan);
    shape.lineTo(xEnd, -ySpan);
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, [fovDeg, rangeM]);

  useEffect(() => {
    return () => {
      wedgeGeo.dispose();
    };
  }, [wedgeGeo]);

  return (
    <mesh geometry={wedgeGeo} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <meshBasicMaterial
        color={hasWarning ? '#F59E0B' : '#38BDF8'}
        transparent
        opacity={0.22}
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
}

function PlannerScene({
  state,
  hasOverlap,
  overlappingObstacleIds,
  cameraInsideActivityArea,
}: SpacePlanner3DCanvasProps) {
  const { room, camera, activityArea, obstacles } = state;

  const activityCenter = plannerPointToThree(
    activityArea.xM + activityArea.widthM / 2,
    activityArea.yM + activityArea.lengthM / 2,
    room
  );
  const cameraPos = plannerPointToThree(camera.xM, camera.yM, room);
  const yawRad = (camera.yawDeg * Math.PI) / 180;
  const fovRangeM = Math.min(Math.max(room.widthM, room.lengthM) * 0.72, 5.5);

  const gridSize = Math.ceil(Math.max(room.widthM, room.lengthM));
  const stateKey = JSON.stringify({ room, camera, activityArea, obstacles, hasOverlap });

  return (
    <>
      <ambientLight intensity={0.85} />
      <directionalLight position={[4, 8, 5]} intensity={1.05} />
      <PlannerCameraRig
        roomMaxDim={Math.max(room.widthM, room.lengthM)}
        stateVersionKey={stateKey}
      />

      {/* Room floor */}
      <mesh position={[0, -0.02, 0]} receiveShadow>
        <boxGeometry args={[room.widthM, 0.04, room.lengthM]} />
        <meshStandardMaterial color="#162238" roughness={0.85} />
      </mesh>
      <gridHelper args={[gridSize, gridSize, '#334155', '#1E293B']} position={[0, 0.005, 0]} />
      <RoomPerimeterOutline widthM={room.widthM} lengthM={room.lengthM} />

      {/* Activity zone */}
      <mesh position={[activityCenter[0], 0.03, activityCenter[2]]}>
        <boxGeometry args={[activityArea.widthM, 0.06, activityArea.lengthM]} />
        <meshStandardMaterial
          color={hasOverlap ? '#D97706' : '#10B981'}
          transparent
          opacity={0.75}
          roughness={0.5}
        />
      </mesh>

      {/* Obstacles */}
      {obstacles.map((obs) => {
        const obsCenter = plannerPointToThree(
          obs.xM + obs.widthM / 2,
          obs.yM + obs.lengthM / 2,
          room
        );
        const isOverlapping = overlappingObstacleIds.includes(obs.id);
        return (
          <mesh key={obs.id} position={[obsCenter[0], 0.28, obsCenter[2]]}>
            <boxGeometry args={[obs.widthM, 0.56, obs.lengthM]} />
            <meshStandardMaterial
              color={isOverlapping ? '#EF4444' : '#94A3B8'}
              roughness={0.6}
            />
          </mesh>
        );
      })}

      {/* Camera stand, head, direction pointer, and FOV wedge */}
      <group position={[cameraPos[0], 0, cameraPos[2]]} rotation={[0, -yawRad, 0]}>
        <mesh position={[0, 0.45, 0]}>
          <cylinderGeometry args={[0.05, 0.09, 0.9, 12]} />
          <meshStandardMaterial
            color={cameraInsideActivityArea ? '#EF4444' : '#38BDF8'}
            roughness={0.4}
          />
        </mesh>
        <mesh position={[0, 0.94, 0]}>
          <boxGeometry args={[0.24, 0.16, 0.18]} />
          <meshStandardMaterial
            color={cameraInsideActivityArea ? '#FCA5A5' : '#E0F2FE'}
            roughness={0.35}
          />
        </mesh>
        {/* Direction arrow shaft along +X */}
        <mesh position={[0.35, 0.94, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.02, 0.02, 0.45, 8]} />
          <meshStandardMaterial color="#C6F36C" roughness={0.3} />
        </mesh>
        <mesh position={[0.6, 0.94, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.06, 0.14, 10]} />
          <meshStandardMaterial color="#C6F36C" roughness={0.3} />
        </mesh>
        <CameraFovWedge
          fovDeg={camera.fovDeg}
          rangeM={fovRangeM}
          hasWarning={cameraInsideActivityArea}
        />
      </group>
    </>
  );
}

export function SpacePlanner3DCanvas(props: SpacePlanner3DCanvasProps) {
  return (
    <div
      className="relative h-80 w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[#091224]"
      data-testid="space-planner-3d-canvas"
    >
      <Canvas
        frameloop="demand"
        dpr={[1, 1.5]}
        camera={{ position: [0, 4.5, 5.5], fov: 45 }}
      >
        <PlannerScene {...props} />
      </Canvas>
    </div>
  );
}

export default SpacePlanner3DCanvas;
