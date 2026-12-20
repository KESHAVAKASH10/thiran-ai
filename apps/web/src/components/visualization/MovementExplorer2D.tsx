import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Eye, EyeOff, FlipHorizontal2, Pause, Play, RotateCcw } from 'lucide-react';
import type { LandmarkFrame, RecordingViewInfo, VisualizationSessionPayload } from '@thiran/contracts';
import {
  computeFittedImageRect,
  isLandmarkReliable,
  mapLandmarkToContainer,
} from '@/lib/landmarkMapping';
import { ArticulatedHuman2D } from './ArticulatedHuman2D';
import type { MovementPlaybackController } from './useMovementPlayback';

interface MovementExplorer2DProps {
  payload: VisualizationSessionPayload;
  playback: MovementPlaybackController;
  overrideFrame?: LandmarkFrame | null;
  highlightedJoints?: string[];
  showFramingGuide?: boolean;
  compact?: boolean;
  allowMirrorToggle?: boolean;
}

export function MovementExplorer2D({
  payload,
  playback,
  overrideFrame,
  highlightedJoints = [],
  showFramingGuide = false,
  compact = false,
  allowMirrorToggle = false,
}: MovementExplorer2DProps) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerSize, setContainerSize] = useState({ width: 480, height: 280 });
  const [mirroredOverride, setMirroredOverride] = useState(payload.viewInfo.mirrored);

  useEffect(() => {
    setMirroredOverride(payload.viewInfo.mirrored);
  }, [payload.viewInfo.mirrored]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setContainerSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const effectiveViewInfo: RecordingViewInfo = useMemo(
    () => ({
      ...payload.viewInfo,
      mirrored: mirroredOverride,
    }),
    [payload.viewInfo, mirroredOverride]
  );

  const activeFrame = overrideFrame ?? playback.currentFrame ?? payload.frames[0] ?? null;

  const fittedRect = useMemo(
    () =>
      computeFittedImageRect(
        containerSize.width,
        containerSize.height,
        effectiveViewInfo.sourceWidth,
        effectiveViewInfo.sourceHeight,
        effectiveViewInfo.objectFit,
        effectiveViewInfo.rotationDeg
      ),
    [containerSize, effectiveViewInfo]
  );

  const mappedPoints = useMemo(() => {
    const map = new Map<string, { x: number; y: number; reliable: boolean }>();
    if (!activeFrame) return map;
    for (const pt of activeFrame.landmarks) {
      map.set(pt.name, mapLandmarkToContainer(pt, containerSize, effectiveViewInfo));
    }
    return map;
  }, [activeFrame, containerSize, effectiveViewInfo]);

  const missingJointCount = useMemo(() => {
    if (!activeFrame) return 0;
    return activeFrame.landmarks.filter((pt) => !isLandmarkReliable(pt)).length;
  }, [activeFrame]);

  const hasVideo = Boolean(payload.mediaUrl && payload.mediaPermitted);

  return (
    <div className="space-y-2.5">
      <div
        ref={containerRef}
        className={`relative w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[#09111E] text-[#F4F7FC] ${
          compact ? 'h-56' : 'h-64 sm:h-76'
        }`}
      >
        {/* Authorized video playback OR neutral Landmark playback canvas */}
        {hasVideo ? (
          <video
            ref={(el) => playback.bindVideoElement(el)}
            src={payload.mediaUrl}
            playsInline
            muted
            className="h-full w-full"
            style={{
              objectFit: effectiveViewInfo.objectFit,
              transform: effectiveViewInfo.mirrored ? 'scaleX(-1)' : undefined,
            }}
          />
        ) : null}

        <svg
          viewBox={`0 0 ${containerSize.width} ${containerSize.height}`}
          className="absolute inset-0 h-full w-full"
          role="img"
          aria-label={t('viz.landmarkPlaybackLabel')}
        >
          {/* Fitted athletic studio / track-lane backdrop when video unavailable */}
          {!hasVideo && (
            <g>
              <defs>
                <linearGradient id="thiran-stage-bg" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0C172B" />
                  <stop offset="68%" stopColor="#132542" />
                  <stop offset="100%" stopColor="#1A2E47" />
                </linearGradient>
                <radialGradient id="thiran-stage-spot" cx="50%" cy="46%" r="48%">
                  <stop offset="0%" stopColor="rgba(56,189,248,0.16)" />
                  <stop offset="100%" stopColor="rgba(12,23,43,0)" />
                </radialGradient>
              </defs>
              <rect
                x={fittedRect.left}
                y={fittedRect.top}
                width={fittedRect.width}
                height={fittedRect.height}
                rx={10}
                fill="url(#thiran-stage-bg)"
                stroke="rgba(184,199,224,0.18)"
                strokeWidth={1}
              />
              <rect
                x={fittedRect.left}
                y={fittedRect.top}
                width={fittedRect.width}
                height={fittedRect.height}
                rx={10}
                fill="url(#thiran-stage-spot)"
              />
              {/* Subtle track lanes on the lower stadium floor */}
              <polygon
                points={`${fittedRect.left + fittedRect.width * 0.14},${fittedRect.top + fittedRect.height * 0.8} ${fittedRect.left + fittedRect.width * 0.86},${fittedRect.top + fittedRect.height * 0.8} ${fittedRect.left + fittedRect.width * 0.96},${fittedRect.top + fittedRect.height * 0.96} ${fittedRect.left + fittedRect.width * 0.04},${fittedRect.top + fittedRect.height * 0.96}`}
                fill="rgba(169,54,23,0.18)"
              />
              <line
                x1={fittedRect.left + fittedRect.width * 0.25}
                y1={fittedRect.top + fittedRect.height * 0.8}
                x2={fittedRect.left + fittedRect.width * 0.18}
                y2={fittedRect.top + fittedRect.height * 0.96}
                stroke="rgba(255,255,255,0.1)"
                strokeWidth={1}
              />
              <line
                x1={fittedRect.left + fittedRect.width * 0.5}
                y1={fittedRect.top + fittedRect.height * 0.8}
                x2={fittedRect.left + fittedRect.width * 0.5}
                y2={fittedRect.top + fittedRect.height * 0.96}
                stroke="rgba(255,255,255,0.1)"
                strokeWidth={1}
              />
              <line
                x1={fittedRect.left + fittedRect.width * 0.75}
                y1={fittedRect.top + fittedRect.height * 0.8}
                x2={fittedRect.left + fittedRect.width * 0.82}
                y2={fittedRect.top + fittedRect.height * 0.96}
                stroke="rgba(255,255,255,0.1)"
                strokeWidth={1}
              />
            </g>
          )}

          {/* Ground reference inside fitted source rectangle */}
          <line
            x1={fittedRect.left + fittedRect.width * 0.06}
            y1={fittedRect.top + fittedRect.height * 0.89}
            x2={fittedRect.left + fittedRect.width * 0.94}
            y2={fittedRect.top + fittedRect.height * 0.89}
            stroke="rgba(198,243,108,0.42)"
            strokeWidth={2}
          />

          {showFramingGuide && (
            <g stroke="#C6F36C" strokeWidth={2} fill="none" strokeDasharray="6 4">
              <rect
                x={fittedRect.left + fittedRect.width * 0.14}
                y={fittedRect.top + fittedRect.height * 0.08}
                width={fittedRect.width * 0.72}
                height={fittedRect.height * 0.83}
                rx={12}
              />
            </g>
          )}

          {/* Articulated Human Athlete + Optional Joint Tracking Overlay */}
          {activeFrame && (
            <ArticulatedHuman2D
              frame={activeFrame}
              mappedPoints={mappedPoints}
              highlightedJoints={highlightedJoints}
              selectedJointFocus={playback.selectedEvidence?.jointFocus}
              showPoseOverlay={playback.showOverlay}
              groundY={fittedRect.top + fittedRect.height * 0.9}
            />
          )}
        </svg>

        {/* Source & Playback Badge */}
        <div className="pointer-events-none absolute left-3 top-2.5 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-bold text-white">
            {payload.source === 'sample'
              ? t('viz.sampleSessionLabel')
              : t('viz.yourSessionLabel')}
          </span>
          {!hasVideo && (
            <span className="rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-[#C6F36C]">
              {t('viz.landmarkPlaybackLabel')}
            </span>
          )}
        </div>

        {/* Bottom timestamp & phase caption */}
        <div className="pointer-events-none absolute inset-x-3 bottom-2.5 flex items-center justify-between gap-2 rounded-lg bg-black/75 px-3 py-1.5 text-xs text-white">
          <span className="truncate">
            {activeFrame?.labelKey
              ? t(activeFrame.labelKey)
              : t('viz.landmarkPlaybackLabel')}
          </span>
          <span className="font-mono text-[#C6F36C]">
            {(playback.currentTimeMs / 1000).toFixed(1)}s / {(playback.durationMs / 1000).toFixed(1)}s
          </span>
        </div>
      </div>

      {/* Explicit missing-landmark status in text */}
      {missingJointCount > 0 && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#FBBF24]/45 bg-[#FBBF24]/10 px-3 py-2 text-xs font-semibold text-[var(--status-warning)]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t('viz.missingLandmarkNotice')}</span>
        </p>
      )}

      {/* Explorer Controls: Play/Pause, Replay, Overlay Toggle, Optional Mirror */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={playback.togglePlay}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-bold text-[var(--on-accent)] cursor-pointer"
          >
            {playback.playing ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('assess.actions.pause')}</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('learn.playDemo')}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={playback.restart}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface)] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('viz.restart')}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => playback.setShowOverlay(!playback.showOverlay)}
            aria-pressed={playback.showOverlay}
            data-testid="toggle-landmark-overlay"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface)] cursor-pointer"
          >
            {playback.showOverlay ? (
              <>
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('viz.toggleOverlayHide')}</span>
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('viz.toggleOverlayShow')}</span>
              </>
            )}
          </button>

          {allowMirrorToggle && (
            <button
              type="button"
              onClick={() => setMirroredOverride((m) => !m)}
              aria-pressed={mirroredOverride}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface)] cursor-pointer"
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('viz.mirrorPreview')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

