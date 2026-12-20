import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import type { LandmarkFrame, VisualizationSessionPayload } from '@thiran/contracts';
import { isLandmarkReliable, shouldDrawBone } from '@/lib/landmarkMapping';
import {
  computeCylinderTransform,
  computeSessionReference,
  worldLandmarkToThree,
  type SessionWorldReference,
} from '@/lib/worldTransform';
import { cn } from '@/lib/cn';

export type TwinCameraPreset = 'front' | 'side' | 'orbit' | 'reset';
export type TwinRepStatus = 'valid' | 'rejected' | 'uncertain' | 'neutral';

const TWIN_STATUS_COLORS: Record<TwinRepStatus, string> = {
  valid: '#22C55E',
  rejected: '#EF4444',
  uncertain: '#F59E0B',
  neutral: '#38BDF8',
};

interface DigitalTwin3DProps {
  payload: VisualizationSessionPayload;
  frame: LandmarkFrame | null;
  highlightedJoints?: string[];
  reducedMotion?: boolean;
  /** Optional status feedback tint inspired by feat/3d-viz-assets skeleton3d.js */
  status?: TwinRepStatus;
  onFallbackTo2D?: () => void;
}

const PRESET_POSITIONS: Record<TwinCameraPreset, [number, number, number]> = {
  front: [0, 0.15, 2.7],
  side: [2.7, 0.15, 0.05],
  orbit: [1.85, 0.85, 2.1],
  reset: [0, 0.15, 2.7],
};

function CameraRig({
  preset,
  presetTrigger,
}: {
  preset: TwinCameraPreset;
  presetTrigger: number;
}) {
  const { camera, gl, invalidate } = useThree();
  const controlsRef = useRef<OrbitControls | null>(null);

  useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    // Prevent orbit controls from capturing normal page wheel scrolling
    controls.enableZoom = false;
    controls.target.set(0, 0, 0);
    controls.addEventListener('change', () => invalidate());
    controlsRef.current = controls;

    return () => {
      controls.dispose();
      controlsRef.current = null;
    };
  }, [camera, gl, invalidate]);

  useEffect(() => {
    const pos = PRESET_POSITIONS[preset];
    camera.position.set(pos[0], pos[1], pos[2]);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
    invalidate();
  }, [preset, presetTrigger, camera, invalidate]);

  return null;
}

function NeutralTwinSkeleton({
  sessionId,
  frame,
  sessionRef,
  highlightedJoints = [],
  status = 'neutral',
}: {
  sessionId: string;
  frame: LandmarkFrame;
  sessionRef: SessionWorldReference;
  highlightedJoints?: string[];
  status?: TwinRepStatus;
}) {
  const { invalidate } = useThree();
  const smoothedJointsRef = useRef<{
    sessionId: string;
    points: Map<string, [number, number, number]>;
  }>({ sessionId, points: new Map() });

  if (smoothedJointsRef.current.sessionId !== sessionId) {
    smoothedJointsRef.current = { sessionId, points: new Map() };
  }

  // Reusable shared geometries and materials for an articulated 3D athletic mannequin
  const resources = useMemo(() => {
    const headGeo = new THREE.SphereGeometry(0.115, 18, 18);
    const headbandGeo = new THREE.TorusGeometry(0.113, 0.015, 10, 24);
    const jointGeo = new THREE.SphereGeometry(0.056, 14, 14);
    const handGeo = new THREE.SphereGeometry(0.044, 12, 12);
    const shoeGeo = new THREE.BoxGeometry(0.09, 0.06, 0.16);
    const chestGeo = new THREE.CylinderGeometry(0.135, 0.105, 1, 16);
    const pelvisGeo = new THREE.SphereGeometry(0.11, 16, 14);
    const limbGeo = new THREE.CylinderGeometry(0.056, 0.042, 1, 12);
    const neckGeo = new THREE.CylinderGeometry(0.042, 0.048, 1, 12);

    const skinMat = new THREE.MeshStandardMaterial({ color: '#DDA47A', roughness: 0.5 });
    const jerseyMat = new THREE.MeshStandardMaterial({ color: '#2563EB', roughness: 0.45 });
    const shortsMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.55 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.4 });
    const accentMat = new THREE.MeshStandardMaterial({ color: '#C6F36C', roughness: 0.3 });
    const focusMat = new THREE.MeshStandardMaterial({ color: '#C6F36C', roughness: 0.25 });

    return {
      headGeo,
      headbandGeo,
      jointGeo,
      handGeo,
      shoeGeo,
      chestGeo,
      pelvisGeo,
      limbGeo,
      neckGeo,
      skinMat,
      jerseyMat,
      shortsMat,
      shoeMat,
      accentMat,
      focusMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      resources.headGeo.dispose();
      resources.headbandGeo.dispose();
      resources.jointGeo.dispose();
      resources.handGeo.dispose();
      resources.shoeGeo.dispose();
      resources.chestGeo.dispose();
      resources.pelvisGeo.dispose();
      resources.limbGeo.dispose();
      resources.neckGeo.dispose();
      resources.skinMat.dispose();
      resources.jerseyMat.dispose();
      resources.shortsMat.dispose();
      resources.shoeMat.dispose();
      resources.accentMat.dispose();
      resources.focusMat.dispose();
    };
  }, [resources]);

  useEffect(() => {
    resources.accentMat.color.set(TWIN_STATUS_COLORS[status]);
    resources.focusMat.color.set(TWIN_STATUS_COLORS[status]);
    invalidate();
  }, [frame, highlightedJoints, status, resources, invalidate]);

  const worldPoints = frame.worldLandmarks ?? [];
  const rawByName = new Map(worldPoints.map((pt) => [pt.name, pt]));
  const posByName = new Map<string, [number, number, number]>();

  for (const pt of worldPoints) {
    if (isLandmarkReliable(pt)) {
      const target = worldLandmarkToThree(pt, sessionRef);
      const prev = smoothedJointsRef.current.points.get(pt.name);
      let nextPos: [number, number, number] = target;
      if (prev) {
        const dist = Math.hypot(target[0] - prev[0], target[1] - prev[1], target[2] - prev[2]);
        if (dist < 0.65) {
          // Low-pass filter + small dead-band eliminates MediaPipe depth tremor
          const alpha = dist < 0.006 ? 0.1 : 0.34;
          const clampStep = (delta: number) => Math.max(-0.14, Math.min(0.14, delta * alpha));
          nextPos = [
            prev[0] + clampStep(target[0] - prev[0]),
            prev[1] + clampStep(target[1] - prev[1]),
            prev[2] + clampStep(target[2] - prev[2]) * 0.72,
          ];
        }
      }
      smoothedJointsRef.current.points.set(pt.name, nextPos);
      posByName.set(pt.name, nextPos);
    }
  }

  const mid = (a?: [number, number, number], b?: [number, number, number]): [number, number, number] | null => {
    if (a && b) return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    return a ?? b ?? null;
  };

  const nosePos = posByName.get('nose');
  const lShoulder = posByName.get('left_shoulder');
  const rShoulder = posByName.get('right_shoulder');
  const shoulderMid = mid(lShoulder, rShoulder);
  const neckXform = shoulderMid && nosePos ? computeCylinderTransform(shoulderMid, nosePos) : null;

  const boneConnections: ReadonlyArray<[string, string]> = [
    ['left_shoulder', 'right_shoulder'],
    ['left_hip', 'right_hip'],
    ['left_shoulder', 'left_hip'],
    ['right_shoulder', 'right_hip'],
    ['left_shoulder', 'left_elbow'],
    ['left_elbow', 'left_wrist'],
    ['right_shoulder', 'right_elbow'],
    ['right_elbow', 'right_wrist'],
    ['left_hip', 'left_knee'],
    ['left_knee', 'left_ankle'],
    ['right_hip', 'right_knee'],
    ['right_knee', 'right_ankle'],
  ];

  // Live person-own landmark projection rig (replaces stylized mannequin;
  // matches feature/core-ai-detection landmark stream + feat/3d-viz-assets status colors)
  return (
    <group data-testid="person-landmark-projection">
      {/* Head / nose projection point + subtle halo ring */}
      {nosePos && (
        <mesh position={nosePos} scale={0.78} geometry={resources.headGeo} material={resources.focusMat} />
      )}
      {neckXform && (
        <mesh
          position={neckXform.midpoint}
          quaternion={neckXform.quaternion}
          scale={[0.45, neckXform.length, 0.45]}
          geometry={resources.limbGeo}
          material={resources.accentMat}
        />
      )}

      {/* Direct bone projection segments strictly from the person's own visible landmarks */}
      {boneConnections.map(([from, to]) => {
        const rawA = rawByName.get(from);
        const rawB = rawByName.get(to);
        if (!shouldDrawBone(rawA, rawB)) return null;
        const posA = posByName.get(from);
        const posB = posByName.get(to);
        if (!posA || !posB) return null;
        const xform = computeCylinderTransform(posA, posB);
        const isFocus = highlightedJoints.includes(from) || highlightedJoints.includes(to);
        return (
          <mesh
            key={`${from}-${to}`}
            position={xform.midpoint}
            quaternion={xform.quaternion}
            scale={[isFocus ? 0.56 : 0.42, xform.length, isFocus ? 0.56 : 0.42]}
            geometry={resources.limbGeo}
            material={isFocus ? resources.focusMat : resources.accentMat}
          />
        );
      })}

      {/* Luminous joint nodes for every reliable detected landmark of the person */}
      {Array.from(posByName.entries()).map(([name, pos]) => {
        if (name === 'nose') return null;
        const isFocus = highlightedJoints.includes(name);
        return (
          <mesh
            key={name}
            position={pos}
            scale={isFocus ? 1.15 : 0.72}
            geometry={resources.jointGeo}
            material={isFocus ? resources.focusMat : resources.accentMat}
          />
        );
      })}
    </group>
  );
}

export default function DigitalTwin3D({
  payload,
  frame,
  highlightedJoints = [],
  status = 'neutral',
  onFallbackTo2D,
}: DigitalTwin3DProps) {
  const { t } = useTranslation();
  const [preset, setPreset] = useState<TwinCameraPreset>('orbit');
  const [presetTrigger, setPresetTrigger] = useState(0);

  const latchedRef = useRef<{ sessionId: string; frameCount: number; ref: SessionWorldReference } | null>(
    null
  );

  const sessionRef = useMemo(() => {
    const hasWorld = payload.frames.some((f) => f.worldLandmarks && f.worldLandmarks.length > 0);
    if (!hasWorld) {
      return computeSessionReference(payload.frames);
    }
    const existing = latchedRef.current;
    // Latch once per session (recompute only when upgrading from 1 live frame to multi-frame replay)
    if (
      existing &&
      existing.sessionId === payload.sessionId &&
      (payload.frames.length <= 1 || existing.frameCount > 1)
    ) {
      return existing.ref;
    }
    const computed = computeSessionReference(payload.frames);
    latchedRef.current = {
      sessionId: payload.sessionId,
      frameCount: payload.frames.length,
      ref: computed,
    };
    return computed;
  }, [payload.sessionId, payload.frames]);

  const handlePreset = (next: TwinCameraPreset) => {
    setPreset(next);
    setPresetTrigger((n) => n + 1);
  };

  if (!payload.hasWorldLandmarks || !frame?.worldLandmarks?.length) {
    return (
      <div className="space-y-3 rounded-2xl border border-[var(--status-warning)]/50 bg-[var(--surface-elevated)] p-5 text-sm">
        <div className="flex items-start gap-2.5 text-[var(--status-warning)]">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p className="font-semibold text-[var(--text)]">{t('viz.worldDepthUnavailable')}</p>
        </div>
        {onFallbackTo2D && (
          <button
            type="button"
            onClick={onFallbackTo2D}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-1.5 text-xs font-bold text-[var(--on-accent)] cursor-pointer"
          >
            <span>{t('viz.backTo2d')}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="relative h-72 w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[#070D19]">
        <Canvas
          frameloop="demand"
          dpr={[1, 1.5]}
          camera={{ position: PRESET_POSITIONS.orbit, fov: 45 }}
        >
          <ambientLight intensity={0.85} />
          <directionalLight position={[2.5, 3.5, 2.5]} intensity={1.1} />
          <gridHelper args={[4, 12, '#363C52', '#1C1F2A']} position={[0, -0.95, 0]} />
          <CameraRig preset={preset} presetTrigger={presetTrigger} />
          <NeutralTwinSkeleton
            sessionId={payload.sessionId}
            frame={frame}
            sessionRef={sessionRef}
            highlightedJoints={highlightedJoints}
            status={status}
          />
        </Canvas>

        {/* Estimated 3D view & timestamp badge */}
        <div className="pointer-events-none absolute left-3 top-2.5 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-bold text-[#C6F36C]">
            {t('viz.estimated3dLabel')}
          </span>
          <span className="rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white">
            {payload.source === 'sample'
              ? t('viz.sampleSessionLabel')
              : t('viz.yourSessionLabel')}
          </span>
        </div>

        <div className="pointer-events-none absolute bottom-2.5 right-3 rounded-lg bg-black/75 px-2.5 py-1 font-mono text-xs text-[#C6F36C]">
          {(frame.timestampMs / 1000).toFixed(1)}s
        </div>
      </div>

      {/* View Controls: Front, Side, Orbit, Reset */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('viz.estimated3dLabel')}>
          {(['front', 'side', 'orbit'] as const).map((viewId) => (
            <button
              key={viewId}
              type="button"
              onClick={() => handlePreset(viewId)}
              aria-pressed={preset === viewId}
              data-testid={`twin-view-${viewId}`}
              className={cn(
                'min-h-9 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer',
                preset === viewId
                  ? 'border-transparent bg-[var(--accent)] text-[var(--on-accent)]'
                  : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)] hover:bg-[var(--surface)]'
              )}
            >
              {t(`viz.views.${viewId}`)}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handlePreset('reset')}
            data-testid="twin-view-reset"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-bold text-[var(--text)] hover:bg-[var(--surface)] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('viz.views.reset')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

