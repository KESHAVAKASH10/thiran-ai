import React, { Suspense, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  Camera,
  CheckCircle2,
  Compass,
  Info,
  Map as MapIcon,
  RotateCcw,
  RotateCw,
  Sparkles,
} from 'lucide-react';
import { contentCatalogAdapter } from '@/adapters/contentCatalogAdapter';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import {
  buildAssessHandoffUrl,
  clampCameraInsideRoom,
  clampRectInsideRoom,
  DEFAULT_SAMPLE_ROOM,
  detectPlannerOverlaps,
  MAX_ROOM_METERS,
  MIN_ROOM_METERS,
  type PlannerRectItem,
  type SpacePlannerState,
  validateRoomDimensions,
} from '@/lib/spacePlanner';

const LazySpacePlanner3DCanvas = React.lazy(() => import('./SpacePlanner3DCanvas'));

export interface SmartSpacePlannerProps {
  initialSportId?: string;
  initialProtocolId?: string;
  className?: string;
}

type SelectedItemId = 'camera' | 'activity' | string;

interface DragSession {
  target: SelectedItemId;
  offsetXM: number;
  offsetYM: number;
}

interface PlannerErrorBoundaryProps {
  onError: () => void;
  children: React.ReactNode;
}

interface PlannerErrorBoundaryState {
  hasError: boolean;
}

class Planner3DErrorBoundary extends React.Component<
  PlannerErrorBoundaryProps,
  PlannerErrorBoundaryState
> {
  constructor(props: PlannerErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): PlannerErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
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

const NUDGE_STEP_M = 0.25;
const ROTATE_STEP_DEG = 15;

const PAD_LEFT = 56;
const PAD_TOP = 42;
const PAD_RIGHT = 28;
const PAD_BOTTOM = 28;
const INNER_MAX_W = 460;
const INNER_MAX_H = 320;

function createInitialState(
  initialSportId?: string,
  initialProtocolId?: string
): SpacePlannerState {
  return {
    ...DEFAULT_SAMPLE_ROOM,
    room: { ...DEFAULT_SAMPLE_ROOM.room },
    camera: { ...DEFAULT_SAMPLE_ROOM.camera },
    activityArea: { ...DEFAULT_SAMPLE_ROOM.activityArea },
    obstacles: DEFAULT_SAMPLE_ROOM.obstacles.map((obs) => ({ ...obs })),
    selectedSportId: initialSportId ?? DEFAULT_SAMPLE_ROOM.selectedSportId,
    selectedProtocolId: initialProtocolId ?? DEFAULT_SAMPLE_ROOM.selectedProtocolId,
  };
}

export function SmartSpacePlanner({
  initialSportId,
  initialProtocolId,
  className,
}: SmartSpacePlannerProps) {
  const { t } = useTranslation();
  const baseId = useId();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<DragSession | null>(null);

  const sports = useMemo(() => contentCatalogAdapter.getSports(), []);

  const [state, setState] = useState<SpacePlannerState>(() =>
    createInitialState(initialSportId, initialProtocolId)
  );
  const [widthDraft, setWidthDraft] = useState(() =>
    String(DEFAULT_SAMPLE_ROOM.room.widthM)
  );
  const [lengthDraft, setLengthDraft] = useState(() =>
    String(DEFAULT_SAMPLE_ROOM.room.lengthM)
  );
  const [roomDimError, setRoomDimError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<'2d' | '3d'>('2d');
  const [selectedItem, setSelectedItem] = useState<SelectedItemId>('camera');
  const [threeLoadFailed, setThreeLoadFailed] = useState(false);

  const webglSupported = useMemo(() => {
    if (activeView !== '3d') return true;
    return detectWebGLSupport();
  }, [activeView]);

  const overlapReport = useMemo(() => detectPlannerOverlaps(state), [state]);
  const assessUrl = useMemo(() => buildAssessHandoffUrl(state), [state]);

  // Keep SVG geometry scaled cleanly inside a predictable viewBox
  const svgMetrics = useMemo(() => {
    const scale = Math.min(
      INNER_MAX_W / state.room.widthM,
      INNER_MAX_H / state.room.lengthM
    );
    const roomPxW = state.room.widthM * scale;
    const roomPxH = state.room.lengthM * scale;
    return {
      scale,
      roomPxW,
      roomPxH,
      svgWidth: PAD_LEFT + roomPxW + PAD_RIGHT,
      svgHeight: PAD_TOP + roomPxH + PAD_BOTTOM,
    };
  }, [state.room.widthM, state.room.lengthM]);

  const toSvgX = useCallback(
    (xM: number) => PAD_LEFT + xM * svgMetrics.scale,
    [svgMetrics.scale]
  );
  const toSvgY = useCallback(
    (yM: number) => PAD_TOP + yM * svgMetrics.scale,
    [svgMetrics.scale]
  );

  const clientToPlannerPoint = useCallback(
    (clientX: number, clientY: number): { xM: number; yM: number } | null => {
      const svg = svgRef.current;
      if (!svg) return null;
      const rect = svg.getBoundingClientRect();
      const rectW = rect.width || svgMetrics.svgWidth;
      const rectH = rect.height || svgMetrics.svgHeight;
      const svgX = ((clientX - rect.left) / rectW) * svgMetrics.svgWidth;
      const svgY = ((clientY - rect.top) / rectH) * svgMetrics.svgHeight;
      return {
        xM: (svgX - PAD_LEFT) / svgMetrics.scale,
        yM: (svgY - PAD_TOP) / svgMetrics.scale,
      };
    },
    [svgMetrics]
  );

  const applyRoomDimensions = useCallback(
    (nextWidthRaw: string, nextLengthRaw: string) => {
      setWidthDraft(nextWidthRaw);
      setLengthDraft(nextLengthRaw);

      const parsedW = Number(nextWidthRaw);
      const parsedL = Number(nextLengthRaw);
      const validation = validateRoomDimensions({
        widthM: parsedW,
        lengthM: parsedL,
      });

      if (!validation.valid || nextWidthRaw.trim() === '' || nextLengthRaw.trim() === '') {
        setRoomDimError(`${MIN_ROOM_METERS}m – ${MAX_ROOM_METERS}m`);
        return;
      }

      setRoomDimError(null);
      const nextRoom = { widthM: validation.widthM, lengthM: validation.lengthM };
      setState((prev) => ({
        ...prev,
        room: nextRoom,
        camera: clampCameraInsideRoom(prev.camera, nextRoom),
        activityArea: clampRectInsideRoom(prev.activityArea, nextRoom),
        obstacles: prev.obstacles.map((obs) => clampRectInsideRoom(obs, nextRoom)),
      }));
    },
    []
  );

  const updateCamera = useCallback(
    (updater: (cam: SpacePlannerState['camera']) => SpacePlannerState['camera']) => {
      setState((prev) => ({
        ...prev,
        camera: clampCameraInsideRoom(updater(prev.camera), prev.room),
      }));
    },
    []
  );

  const updateActivityArea = useCallback(
    (updater: (area: PlannerRectItem) => PlannerRectItem) => {
      setState((prev) => ({
        ...prev,
        activityArea: clampRectInsideRoom(updater(prev.activityArea), prev.room),
      }));
    },
    []
  );

  const updateObstacle = useCallback(
    (obstacleId: string, updater: (obs: PlannerRectItem) => PlannerRectItem) => {
      setState((prev) => ({
        ...prev,
        obstacles: prev.obstacles.map((obs) =>
          obs.id === obstacleId ? clampRectInsideRoom(updater(obs), prev.room) : obs
        ),
      }));
    },
    []
  );

  const moveItemToPoint = useCallback(
    (target: SelectedItemId, xM: number, yM: number, centerRect = false) => {
      if (target === 'camera') {
        updateCamera((cam) => ({ ...cam, xM, yM }));
        return;
      }
      if (target === 'activity') {
        updateActivityArea((area) => ({
          ...area,
          xM: centerRect ? xM - area.widthM / 2 : xM,
          yM: centerRect ? yM - area.lengthM / 2 : yM,
        }));
        return;
      }
      updateObstacle(target, (obs) => ({
        ...obs,
        xM: centerRect ? xM - obs.widthM / 2 : xM,
        yM: centerRect ? yM - obs.lengthM / 2 : yM,
      }));
    },
    [updateActivityArea, updateCamera, updateObstacle]
  );

  const nudgeItem = useCallback(
    (target: SelectedItemId, dxM: number, dyM: number) => {
      if (target === 'camera') {
        updateCamera((cam) => ({ ...cam, xM: cam.xM + dxM, yM: cam.yM + dyM }));
        return;
      }
      if (target === 'activity') {
        updateActivityArea((area) => ({ ...area, xM: area.xM + dxM, yM: area.yM + dyM }));
        return;
      }
      updateObstacle(target, (obs) => ({ ...obs, xM: obs.xM + dxM, yM: obs.yM + dyM }));
    },
    [updateActivityArea, updateCamera, updateObstacle]
  );

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = clientToPlannerPoint(e.clientX, e.clientY);
    if (!pt) return;
    // Empty floor click moves the currently selected item smoothly
    moveItemToPoint(selectedItem, pt.xM, pt.yM, true);
  };

  const startItemDrag = (
    e: React.PointerEvent<SVGGElement | SVGRectElement>,
    target: SelectedItemId,
    originX: number,
    originY: number
  ) => {
    e.stopPropagation();
    setSelectedItem(target);
    const pt = clientToPlannerPoint(e.clientX, e.clientY);
    if (!pt) return;
    dragRef.current = {
      target,
      offsetXM: pt.xM - originX,
      offsetYM: pt.yM - originY,
    };
    try {
      svgRef.current?.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore pointer capture unsupported in test environments
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current) return;
    const pt = clientToPlannerPoint(e.clientX, e.clientY);
    if (!pt) return;
    const { target, offsetXM, offsetYM } = dragRef.current;
    moveItemToPoint(target, pt.xM - offsetXM, pt.yM - offsetYM, false);
  };

  const endItemDrag = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    try {
      if (svgRef.current?.hasPointerCapture?.(e.pointerId)) {
        svgRef.current.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release failures
    }
  };

  const handleItemKeyDown = (
    e: React.KeyboardEvent,
    target: SelectedItemId
  ) => {
    switch (e.key) {
      case 'ArrowLeft':
        e.preventDefault();
        nudgeItem(target, -NUDGE_STEP_M, 0);
        break;
      case 'ArrowRight':
        e.preventDefault();
        nudgeItem(target, NUDGE_STEP_M, 0);
        break;
      case 'ArrowUp':
        e.preventDefault();
        nudgeItem(target, 0, -NUDGE_STEP_M);
        break;
      case 'ArrowDown':
        e.preventDefault();
        nudgeItem(target, 0, NUDGE_STEP_M);
        break;
      default:
        break;
    }
  };

  const handleUseSampleRoom = () => {
    const sample = createInitialState();
    setState(sample);
    setWidthDraft(String(sample.room.widthM));
    setLengthDraft(String(sample.room.lengthM));
    setRoomDimError(null);
    setSelectedItem('camera');
  };

  const handleReset = () => {
    const resetState = createInitialState(initialSportId, initialProtocolId);
    setState(resetState);
    setWidthDraft(String(resetState.room.widthM));
    setLengthDraft(String(resetState.room.lengthM));
    setRoomDimError(null);
    setSelectedItem('camera');
    setActiveView('2d');
    setThreeLoadFailed(false);
  };

  const handleSportChange = (sportId: string) => {
    const matched = sports.find((s) => s.id === sportId);
    if (!matched) return;
    setState((prev) => ({
      ...prev,
      selectedSportId: matched.id,
      selectedProtocolId: matched.protocolId,
    }));
  };

  // Compute SVG geometry for camera arrow + FOV cone
  const cameraSvgX = toSvgX(state.camera.xM);
  const cameraSvgY = toSvgY(state.camera.yM);
  const yawRad = (state.camera.yawDeg * Math.PI) / 180;
  const halfFovRad = ((state.camera.fovDeg / 2) * Math.PI) / 180;
  const coneLengthM = Math.min(
    Math.max(state.room.widthM, state.room.lengthM) * 0.8,
    5.5
  );
  const coneLeftPt = {
    x: toSvgX(state.camera.xM + Math.cos(yawRad - halfFovRad) * coneLengthM),
    y: toSvgY(state.camera.yM + Math.sin(yawRad - halfFovRad) * coneLengthM),
  };
  const coneRightPt = {
    x: toSvgX(state.camera.xM + Math.cos(yawRad + halfFovRad) * coneLengthM),
    y: toSvgY(state.camera.yM + Math.sin(yawRad + halfFovRad) * coneLengthM),
  };
  const arrowLenPx = Math.max(24, Math.min(44, svgMetrics.scale * 0.7));
  const arrowTipX = cameraSvgX + Math.cos(yawRad) * arrowLenPx;
  const arrowTipY = cameraSvgY + Math.sin(yawRad) * arrowLenPx;
  const arrowHeadSize = 7;
  const arrowWing1X = arrowTipX - Math.cos(yawRad - 0.5) * arrowHeadSize;
  const arrowWing1Y = arrowTipY - Math.sin(yawRad - 0.5) * arrowHeadSize;
  const arrowWing2X = arrowTipX - Math.cos(yawRad + 0.5) * arrowHeadSize;
  const arrowWing2Y = arrowTipY - Math.sin(yawRad + 0.5) * arrowHeadSize;

  const gridStepM = Math.max(state.room.widthM, state.room.lengthM) > 12 ? 2 : 1;
  const verticalGridLines: number[] = [];
  for (let m = gridStepM; m < state.room.widthM; m += gridStepM) {
    verticalGridLines.push(m);
  }
  const horizontalGridLines: number[] = [];
  for (let m = gridStepM; m < state.room.lengthM; m += gridStepM) {
    horizontalGridLines.push(m);
  }

  const clipPathId = `${baseId}-room-clip`;
  const arrowClipSafe = Number.isFinite(arrowTipX) && Number.isFinite(arrowTipY);
  const canRender3D = activeView === '3d' && webglSupported && !threeLoadFailed;

  return (
    <section
      aria-labelledby={`${baseId}-heading`}
      className={cn(
        'rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6',
        className
      )}
    >
      {/* Header & Top Action Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('viz.planner.eyebrow')}</span>
          </p>
          <h2
            id={`${baseId}-heading`}
            className="font-display-heading mt-2.5 text-xl font-bold text-[var(--text)] sm:text-2xl"
          >
            {t('viz.planner.title')}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">
            {t('viz.planner.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleUseSampleRoom}>
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('viz.planner.useSampleRoom')}</span>
          </Button>
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('viz.planner.reset')}</span>
          </Button>
          <Link
            to={assessUrl}
            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-1.5 text-sm font-semibold text-[var(--on-accent)] shadow-sm transition-opacity hover:opacity-92"
          >
            <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('viz.planner.openAssess')}</span>
          </Link>
        </div>
      </div>

      {/* Planning readiness disclaimer */}
      <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2.5 text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
        <span>{t('viz.planner.planningNote')}</span>
      </div>

      {/* Overlap or Clear Space Status */}
      <div
        role="status"
        aria-live="polite"
        data-testid="planner-status-banner"
        className={cn(
          'mt-3 flex items-center gap-2.5 rounded-2xl border px-4 py-2.5 text-xs font-semibold sm:text-sm',
          overlapReport.hasOverlap
            ? 'border-[var(--status-danger)]/50 bg-[var(--status-danger)]/10 text-[var(--status-danger)]'
            : 'border-[var(--status-positive)]/50 bg-[var(--status-positive)]/10 text-[var(--status-positive)]'
        )}
      >
        {overlapReport.hasOverlap ? (
          <>
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('viz.planner.overlapWarning')}</span>
          </>
        ) : (
          <>
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {t('viz.planner.clearSpace', {
                width: state.room.widthM,
                length: state.room.lengthM,
              })}
            </span>
          </>
        )}
      </div>

      {/* Main Synchronized Planner Grid */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: 2D Floor Plan / Lazy 3D View */}
        <div className="space-y-3 lg:col-span-7">
          {/* View Mode Switcher & Active Click Target */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-1"
              role="group"
              aria-label={t('viz.planner.eyebrow')}
            >
              <button
                type="button"
                onClick={() => setActiveView('2d')}
                aria-pressed={activeView === '2d'}
                className={cn(
                  'inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer',
                  activeView === '2d'
                    ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                    : 'text-[var(--text)] hover:bg-[var(--surface)]'
                )}
              >
                <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('viz.planner.view2d')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setThreeLoadFailed(false);
                  setActiveView('3d');
                }}
                aria-pressed={activeView === '3d'}
                className={cn(
                  'inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer',
                  activeView === '3d'
                    ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                    : 'text-[var(--text)] hover:bg-[var(--surface)]'
                )}
              >
                <Box className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('viz.planner.view3d')}</span>
              </button>
            </div>

            {activeView === '2d' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedItem('camera')}
                  aria-pressed={selectedItem === 'camera'}
                  className={cn(
                    'rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer',
                    selectedItem === 'camera'
                      ? 'border-transparent bg-[var(--accent)] text-[var(--on-accent)]'
                      : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)]'
                  )}
                >
                  CAM
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedItem('activity')}
                  aria-pressed={selectedItem === 'activity'}
                  className={cn(
                    'rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer',
                    selectedItem === 'activity'
                      ? 'border-transparent bg-[var(--accent)] text-[var(--on-accent)]'
                      : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)]'
                  )}
                >
                  {state.activityArea.label}
                </button>
                {state.obstacles.map((obs) => (
                  <button
                    key={obs.id}
                    type="button"
                    onClick={() => setSelectedItem(obs.id)}
                    aria-pressed={selectedItem === obs.id}
                    className={cn(
                      'rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer',
                      selectedItem === obs.id
                        ? 'border-transparent bg-[var(--accent)] text-[var(--on-accent)]'
                        : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)]'
                    )}
                  >
                    {obs.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 3D Preview (lazy-loaded ONLY when activeView === '3d') */}
          {activeView === '3d' && (
            <>
              {canRender3D ? (
                <Planner3DErrorBoundary onError={() => setThreeLoadFailed(true)}>
                  <Suspense
                    fallback={
                      <div className="flex h-80 items-center justify-center rounded-2xl border border-[var(--border)] bg-[#091224] text-sm font-semibold text-slate-200">
                        {t('assess.viewer3d.loading')}
                      </div>
                    }
                  >
                    <LazySpacePlanner3DCanvas
                      state={state}
                      hasOverlap={overlapReport.hasOverlap}
                      overlappingObstacleIds={overlapReport.overlappingObstacleIds}
                      cameraInsideActivityArea={overlapReport.cameraInsideActivityArea}
                    />
                  </Suspense>
                </Planner3DErrorBoundary>
              ) : (
                <div
                  data-testid="planner-3d-fallback"
                  className="space-y-3 rounded-2xl border border-[var(--status-warning)]/50 bg-[var(--surface-elevated)] p-4 text-sm"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-warning)]"
                      aria-hidden="true"
                    />
                    <p className="font-semibold text-[var(--text)]">
                      {t('assess.viewer3d.unavailable')}
                    </p>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setActiveView('2d')}
                  >
                    {t('viz.planner.view2d')}
                  </Button>
                </div>
              )}
            </>
          )}

          {/* 2D SVG Floor Plan (shown when activeView === '2d' OR when 3D falls back) */}
          {(activeView === '2d' || !canRender3D) && (
            <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[#0F172A] p-3">
              <svg
                ref={svgRef}
                role="img"
                aria-label={t('viz.planner.view2d')}
                data-testid="planner-2d-svg"
                viewBox={`0 0 ${svgMetrics.svgWidth} ${svgMetrics.svgHeight}`}
                className="h-auto w-full select-none touch-none"
                onPointerDown={handleSvgPointerDown}
                onPointerMove={handleSvgPointerMove}
                onPointerUp={endItemDrag}
                onPointerCancel={endItemDrag}
              >
                <defs>
                  <clipPath id={clipPathId}>
                    <rect
                      x={PAD_LEFT}
                      y={PAD_TOP}
                      width={svgMetrics.roomPxW}
                      height={svgMetrics.roomPxH}
                    />
                  </clipPath>
                </defs>

                {/* Room width dimension label (top) */}
                <line
                  x1={PAD_LEFT}
                  y1={PAD_TOP - 16}
                  x2={PAD_LEFT + svgMetrics.roomPxW}
                  y2={PAD_TOP - 16}
                  stroke="#94A3B8"
                  strokeWidth={1.5}
                />
                <text
                  x={PAD_LEFT + svgMetrics.roomPxW / 2}
                  y={PAD_TOP - 22}
                  textAnchor="middle"
                  fill="#E2E8F0"
                  fontSize={12}
                  fontWeight={700}
                >
                  {state.room.widthM.toFixed(1)} m
                </text>

                {/* Room length dimension label (left) */}
                <line
                  x1={PAD_LEFT - 16}
                  y1={PAD_TOP}
                  x2={PAD_LEFT - 16}
                  y2={PAD_TOP + svgMetrics.roomPxH}
                  stroke="#94A3B8"
                  strokeWidth={1.5}
                />
                <text
                  x={PAD_LEFT - 24}
                  y={PAD_TOP + svgMetrics.roomPxH / 2}
                  textAnchor="middle"
                  fill="#E2E8F0"
                  fontSize={12}
                  fontWeight={700}
                  transform={`rotate(-90 ${PAD_LEFT - 24} ${PAD_TOP + svgMetrics.roomPxH / 2})`}
                >
                  {state.room.lengthM.toFixed(1)} m
                </text>

                {/* Room floor perimeter */}
                <rect
                  data-testid="planner-room-rect"
                  x={PAD_LEFT}
                  y={PAD_TOP}
                  width={svgMetrics.roomPxW}
                  height={svgMetrics.roomPxH}
                  fill="#17233B"
                  stroke="#CBD5E1"
                  strokeWidth={2}
                  rx={4}
                />

                {/* Meter grid lines */}
                {verticalGridLines.map((m) => (
                  <line
                    key={`gx-${m}`}
                    x1={toSvgX(m)}
                    y1={PAD_TOP}
                    x2={toSvgX(m)}
                    y2={PAD_TOP + svgMetrics.roomPxH}
                    stroke="#243452"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                ))}
                {horizontalGridLines.map((m) => (
                  <line
                    key={`gy-${m}`}
                    x1={PAD_LEFT}
                    y1={toSvgY(m)}
                    x2={PAD_LEFT + svgMetrics.roomPxW}
                    y2={toSvgY(m)}
                    stroke="#243452"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                ))}

                {/* Illustrative Field-of-View cone clipped inside room */}
                <polygon
                  data-testid="planner-fov-cone"
                  clipPath={`url(#${clipPathId})`}
                  points={`${cameraSvgX},${cameraSvgY} ${coneLeftPt.x},${coneLeftPt.y} ${coneRightPt.x},${coneRightPt.y}`}
                  fill={
                    overlapReport.cameraInsideActivityArea
                      ? 'rgba(245, 158, 11, 0.22)'
                      : 'rgba(56, 189, 248, 0.20)'
                  }
                  stroke={
                    overlapReport.cameraInsideActivityArea ? '#F59E0B' : '#38BDF8'
                  }
                  strokeOpacity={0.5}
                  strokeWidth={1}
                  className="pointer-events-none"
                />

                {/* Activity Area Rectangle */}
                <g
                  tabIndex={0}
                  role="button"
                  aria-label={`${state.activityArea.label} (${state.activityArea.xM}m, ${state.activityArea.yM}m)`}
                  data-testid="planner-activity-rect"
                  className="cursor-grab focus:outline-none"
                  onPointerDown={(e) =>
                    startItemDrag(
                      e,
                      'activity',
                      state.activityArea.xM,
                      state.activityArea.yM
                    )
                  }
                  onKeyDown={(e) => handleItemKeyDown(e, 'activity')}
                >
                  <rect
                    x={toSvgX(state.activityArea.xM)}
                    y={toSvgY(state.activityArea.yM)}
                    width={state.activityArea.widthM * svgMetrics.scale}
                    height={state.activityArea.lengthM * svgMetrics.scale}
                    fill={
                      overlapReport.hasOverlap
                        ? 'rgba(245, 158, 11, 0.28)'
                        : 'rgba(16, 185, 129, 0.28)'
                    }
                    stroke={
                      selectedItem === 'activity'
                        ? '#FACC15'
                        : overlapReport.hasOverlap
                          ? '#F59E0B'
                          : '#34D399'
                    }
                    strokeWidth={selectedItem === 'activity' ? 2.5 : 2}
                    rx={4}
                  />
                  <text
                    x={
                      toSvgX(state.activityArea.xM) +
                      (state.activityArea.widthM * svgMetrics.scale) / 2
                    }
                    y={
                      toSvgY(state.activityArea.yM) +
                      (state.activityArea.lengthM * svgMetrics.scale) / 2 -
                      4
                    }
                    textAnchor="middle"
                    fill="#ECFDF5"
                    fontSize={11}
                    fontWeight={700}
                    className="pointer-events-none"
                  >
                    {state.activityArea.label}
                  </text>
                  <text
                    x={
                      toSvgX(state.activityArea.xM) +
                      (state.activityArea.widthM * svgMetrics.scale) / 2
                    }
                    y={
                      toSvgY(state.activityArea.yM) +
                      (state.activityArea.lengthM * svgMetrics.scale) / 2 +
                      11
                    }
                    textAnchor="middle"
                    fill="#A7F3D0"
                    fontSize={10}
                    className="pointer-events-none"
                  >
                    {state.activityArea.widthM.toFixed(1)}m ×{' '}
                    {state.activityArea.lengthM.toFixed(1)}m
                  </text>
                </g>

                {/* Obstacles */}
                {state.obstacles.map((obs) => {
                  const isOverlapping = overlapReport.overlappingObstacleIds.includes(
                    obs.id
                  );
                  const isSelected = selectedItem === obs.id;
                  return (
                    <g
                      key={obs.id}
                      tabIndex={0}
                      role="button"
                      aria-label={`${obs.label} (${obs.xM}m, ${obs.yM}m)`}
                      data-testid={`planner-obstacle-${obs.id}`}
                      className="cursor-grab focus:outline-none"
                      onPointerDown={(e) =>
                        startItemDrag(e, obs.id, obs.xM, obs.yM)
                      }
                      onKeyDown={(e) => handleItemKeyDown(e, obs.id)}
                    >
                      <rect
                        x={toSvgX(obs.xM)}
                        y={toSvgY(obs.yM)}
                        width={obs.widthM * svgMetrics.scale}
                        height={obs.lengthM * svgMetrics.scale}
                        fill={
                          isOverlapping
                            ? 'rgba(239, 68, 68, 0.45)'
                            : 'rgba(148, 163, 184, 0.35)'
                        }
                        stroke={
                          isSelected
                            ? '#FACC15'
                            : isOverlapping
                              ? '#EF4444'
                              : '#CBD5E1'
                        }
                        strokeWidth={isSelected ? 2.5 : 1.75}
                        rx={4}
                      />
                      <text
                        x={toSvgX(obs.xM) + (obs.widthM * svgMetrics.scale) / 2}
                        y={toSvgY(obs.yM) + (obs.lengthM * svgMetrics.scale) / 2 + 4}
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontSize={10}
                        fontWeight={700}
                        className="pointer-events-none"
                      >
                        {obs.label}
                      </text>
                    </g>
                  );
                })}

                {/* Camera viewing direction arrow */}
                {arrowClipSafe && (
                  <g
                    data-testid="planner-camera-arrow"
                    className="pointer-events-none"
                  >
                    <line
                      x1={cameraSvgX}
                      y1={cameraSvgY}
                      x2={arrowTipX}
                      y2={arrowTipY}
                      stroke="#C6F36C"
                      strokeWidth={2.5}
                    />
                    <polygon
                      points={`${arrowTipX},${arrowTipY} ${arrowWing1X},${arrowWing1Y} ${arrowWing2X},${arrowWing2Y}`}
                      fill="#C6F36C"
                    />
                  </g>
                )}

                {/* Camera marker */}
                <g
                  tabIndex={0}
                  role="button"
                  aria-label={`Camera (${state.camera.xM}m, ${state.camera.yM}m, ${state.camera.yawDeg}°)`}
                  data-testid="planner-camera-marker"
                  className="cursor-grab focus:outline-none"
                  onPointerDown={(e) =>
                    startItemDrag(
                      e,
                      'camera',
                      state.camera.xM,
                      state.camera.yM
                    )
                  }
                  onKeyDown={(e) => handleItemKeyDown(e, 'camera')}
                >
                  <circle
                    cx={cameraSvgX}
                    cy={cameraSvgY}
                    r={13}
                    fill={
                      overlapReport.cameraInsideActivityArea
                        ? '#EF4444'
                        : '#0284C7'
                    }
                    stroke={selectedItem === 'camera' ? '#FACC15' : '#E0F2FE'}
                    strokeWidth={selectedItem === 'camera' ? 2.5 : 2}
                  />
                  <text
                    x={cameraSvgX}
                    y={cameraSvgY + 3.5}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize={8.5}
                    fontWeight={800}
                    className="pointer-events-none"
                  >
                    CAM
                  </text>
                </g>
              </svg>
            </div>
          )}
        </div>

        {/* Right: Keyboard-Accessible Numeric Inputs & Directional Nudge Controls */}
        <div className="space-y-4 lg:col-span-5">
          {/* Room Dimensions & Sport Protocol */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor={`${baseId}-room-width`}
                  className="block text-xs font-bold text-[var(--text-muted)]"
                >
                  {t('viz.planner.widthLabel')}
                </label>
                <input
                  id={`${baseId}-room-width`}
                  type="number"
                  min={MIN_ROOM_METERS}
                  max={MAX_ROOM_METERS}
                  step="0.5"
                  value={widthDraft}
                  onChange={(e) => applyRoomDimensions(e.target.value, lengthDraft)}
                  className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-semibold text-[var(--text)]"
                />
              </div>
              <div>
                <label
                  htmlFor={`${baseId}-room-length`}
                  className="block text-xs font-bold text-[var(--text-muted)]"
                >
                  {t('viz.planner.lengthLabel')}
                </label>
                <input
                  id={`${baseId}-room-length`}
                  type="number"
                  min={MIN_ROOM_METERS}
                  max={MAX_ROOM_METERS}
                  step="0.5"
                  value={lengthDraft}
                  onChange={(e) => applyRoomDimensions(widthDraft, e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-semibold text-[var(--text)]"
                />
              </div>
            </div>

            {roomDimError && (
              <p
                role="alert"
                className="mt-2 text-xs font-semibold text-[var(--status-danger)]"
              >
                {roomDimError}
              </p>
            )}

            <div className="mt-3">
              <label
                htmlFor={`${baseId}-sport-select`}
                className="block text-xs font-bold text-[var(--text-muted)]"
              >
                {t('assess.protocolLabel')}
              </label>
              <select
                id={`${baseId}-sport-select`}
                value={state.selectedSportId}
                onChange={(e) => handleSportChange(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-semibold text-[var(--text)]"
              >
                {sports.map((sport) => (
                  <option key={sport.id} value={sport.id}>
                    {t(sport.titleKey)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Camera Numeric Inputs & Nudge / Rotate Controls */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
              CAM
            </p>
            <div className="mt-2 grid grid-cols-3 gap-2.5">
              <PlannerNumberField
                id={`${baseId}-cam-x`}
                label={t('viz.planner.cameraX')}
                value={state.camera.xM}
                step={0.25}
                min={0.15}
                max={state.room.widthM - 0.15}
                onCommit={(val) => updateCamera((cam) => ({ ...cam, xM: val }))}
              />
              <PlannerNumberField
                id={`${baseId}-cam-y`}
                label={t('viz.planner.cameraY')}
                value={state.camera.yM}
                step={0.25}
                min={0.15}
                max={state.room.lengthM - 0.15}
                onCommit={(val) => updateCamera((cam) => ({ ...cam, yM: val }))}
              />
              <PlannerNumberField
                id={`${baseId}-cam-yaw`}
                label={t('viz.planner.cameraYaw')}
                value={state.camera.yawDeg}
                step={15}
                onCommit={(val) => updateCamera((cam) => ({ ...cam, yawDeg: val }))}
              />
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Camera nudge">
              <NudgeButton
                ariaLabel={`Camera ${t('viz.planner.nudgeLeft')}`}
                label={t('viz.planner.nudgeLeft')}
                icon={<ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => nudgeItem('camera', -NUDGE_STEP_M, 0)}
              />
              <NudgeButton
                ariaLabel={`Camera ${t('viz.planner.nudgeRight')}`}
                label={t('viz.planner.nudgeRight')}
                icon={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => nudgeItem('camera', NUDGE_STEP_M, 0)}
              />
              <NudgeButton
                ariaLabel={`Camera ${t('viz.planner.nudgeUp')}`}
                label={t('viz.planner.nudgeUp')}
                icon={<ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => nudgeItem('camera', 0, -NUDGE_STEP_M)}
              />
              <NudgeButton
                ariaLabel={`Camera ${t('viz.planner.nudgeDown')}`}
                label={t('viz.planner.nudgeDown')}
                icon={<ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => nudgeItem('camera', 0, NUDGE_STEP_M)}
              />
              <NudgeButton
                ariaLabel={t('viz.planner.rotateLeft')}
                label={t('viz.planner.rotateLeft')}
                icon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() =>
                  updateCamera((cam) => ({ ...cam, yawDeg: cam.yawDeg - ROTATE_STEP_DEG }))
                }
              />
              <NudgeButton
                ariaLabel={t('viz.planner.rotateRight')}
                label={t('viz.planner.rotateRight')}
                icon={<RotateCw className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() =>
                  updateCamera((cam) => ({ ...cam, yawDeg: cam.yawDeg + ROTATE_STEP_DEG }))
                }
              />
            </div>
          </div>

          {/* Activity Area Numeric Inputs & Nudge Controls */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--status-positive)]">
              {state.activityArea.label}
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              <PlannerNumberField
                id={`${baseId}-zone-x`}
                label={t('viz.planner.zoneX')}
                value={state.activityArea.xM}
                step={0.25}
                min={0}
                max={Math.max(0, state.room.widthM - state.activityArea.widthM)}
                onCommit={(val) => updateActivityArea((area) => ({ ...area, xM: val }))}
              />
              <PlannerNumberField
                id={`${baseId}-zone-y`}
                label={t('viz.planner.zoneY')}
                value={state.activityArea.yM}
                step={0.25}
                min={0}
                max={Math.max(0, state.room.lengthM - state.activityArea.lengthM)}
                onCommit={(val) => updateActivityArea((area) => ({ ...area, yM: val }))}
              />
            </div>

            <div
              className="mt-3 flex flex-wrap gap-1.5"
              role="group"
              aria-label={`${state.activityArea.label} nudge`}
            >
              <NudgeButton
                ariaLabel={`${state.activityArea.label} ${t('viz.planner.nudgeLeft')}`}
                label={t('viz.planner.nudgeLeft')}
                icon={<ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => nudgeItem('activity', -NUDGE_STEP_M, 0)}
              />
              <NudgeButton
                ariaLabel={`${state.activityArea.label} ${t('viz.planner.nudgeRight')}`}
                label={t('viz.planner.nudgeRight')}
                icon={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => nudgeItem('activity', NUDGE_STEP_M, 0)}
              />
              <NudgeButton
                ariaLabel={`${state.activityArea.label} ${t('viz.planner.nudgeUp')}`}
                label={t('viz.planner.nudgeUp')}
                icon={<ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => nudgeItem('activity', 0, -NUDGE_STEP_M)}
              />
              <NudgeButton
                ariaLabel={`${state.activityArea.label} ${t('viz.planner.nudgeDown')}`}
                label={t('viz.planner.nudgeDown')}
                icon={<ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => nudgeItem('activity', 0, NUDGE_STEP_M)}
              />
            </div>
          </div>

          {/* Obstacles Numeric Inputs & Nudge Controls */}
          {state.obstacles.map((obs) => (
            <div
              key={obs.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                {obs.label}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                <PlannerNumberField
                  id={`${baseId}-${obs.id}-x`}
                  label={t('viz.planner.obstacleX')}
                  value={obs.xM}
                  step={0.25}
                  min={0}
                  max={Math.max(0, state.room.widthM - obs.widthM)}
                  onCommit={(val) =>
                    updateObstacle(obs.id, (prevObs) => ({ ...prevObs, xM: val }))
                  }
                />
                <PlannerNumberField
                  id={`${baseId}-${obs.id}-y`}
                  label={t('viz.planner.obstacleY')}
                  value={obs.yM}
                  step={0.25}
                  min={0}
                  max={Math.max(0, state.room.lengthM - obs.lengthM)}
                  onCommit={(val) =>
                    updateObstacle(obs.id, (prevObs) => ({ ...prevObs, yM: val }))
                  }
                />
              </div>

              <div
                className="mt-3 flex flex-wrap gap-1.5"
                role="group"
                aria-label={`${obs.label} nudge`}
              >
                <NudgeButton
                  ariaLabel={`${obs.label} ${t('viz.planner.nudgeLeft')}`}
                  label={t('viz.planner.nudgeLeft')}
                  icon={<ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => nudgeItem(obs.id, -NUDGE_STEP_M, 0)}
                />
                <NudgeButton
                  ariaLabel={`${obs.label} ${t('viz.planner.nudgeRight')}`}
                  label={t('viz.planner.nudgeRight')}
                  icon={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => nudgeItem(obs.id, NUDGE_STEP_M, 0)}
                />
                <NudgeButton
                  ariaLabel={`${obs.label} ${t('viz.planner.nudgeUp')}`}
                  label={t('viz.planner.nudgeUp')}
                  icon={<ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => nudgeItem(obs.id, 0, -NUDGE_STEP_M)}
                />
                <NudgeButton
                  ariaLabel={`${obs.label} ${t('viz.planner.nudgeDown')}`}
                  label={t('viz.planner.nudgeDown')}
                  icon={<ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => nudgeItem(obs.id, 0, NUDGE_STEP_M)}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function PlannerNumberField({
  id,
  label,
  value,
  step,
  min,
  max,
  onCommit,
}: {
  id: string;
  label: string;
  value: number;
  step: number;
  min?: number;
  max?: number;
  onCommit: (nextValue: number) => void;
}) {
  const [draft, setDraft] = useState(() => String(value));
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(String(value));
    }
  }, [value, isFocused]);

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-xs font-bold text-[var(--text-muted)]"
      >
        {label}
      </label>
      <input
        id={id}
        type="number"
        step={step}
        min={min}
        max={max}
        value={draft}
        onFocus={() => setIsFocused(true)}
        onBlur={() => {
          setIsFocused(false);
          setDraft(String(value));
        }}
        onChange={(e) => {
          const next = e.target.value;
          setDraft(next);
          if (next.trim() === '') return;
          const parsed = Number(next);
          if (Number.isFinite(parsed)) {
            onCommit(parsed);
          }
        }}
        className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-sm font-semibold text-[var(--text)]"
      />
    </div>
  );
}

function NudgeButton({
  ariaLabel,
  label,
  icon,
  onClick,
}: {
  ariaLabel: string;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={onClick}
      className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-semibold text-[var(--text)] transition-colors hover:bg-[var(--surface)] cursor-pointer"
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

export default SmartSpacePlanner;
