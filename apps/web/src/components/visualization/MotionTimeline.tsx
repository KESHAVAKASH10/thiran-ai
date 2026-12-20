import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, HelpCircle } from 'lucide-react';
import type { VisualizationEvidenceMarker, VisualizationSessionPayload } from '@thiran/contracts';
import { translateReasonCode } from '@/i18n';
import { cn } from '@/lib/cn';
import type { MovementPlaybackController, PlaybackSpeed } from './useMovementPlayback';

interface MotionTimelineProps {
  payload: VisualizationSessionPayload;
  playback: MovementPlaybackController;
  compact?: boolean;
}

const SPEED_OPTIONS: PlaybackSpeed[] = [0.5, 1, 1.5];

function getStatusBadge(status: VisualizationEvidenceMarker['status']) {
  if (status === 'good') {
    return {
      icon: CheckCircle2,
      pillClass: 'border-[var(--status-positive)]/50 bg-[var(--status-positive)]/15 text-[var(--status-positive)]',
      bandClass: 'bg-[var(--status-positive)]/35',
    };
  }
  if (status === 'attention') {
    return {
      icon: AlertTriangle,
      pillClass: 'border-[var(--status-warning)]/50 bg-[var(--status-warning)]/15 text-[var(--status-warning)]',
      bandClass: 'bg-[var(--status-warning)]/35',
    };
  }
  // Visually distinct insufficient / unavailable intervals
  return {
    icon: HelpCircle,
    pillClass: 'border-dashed border-[var(--status-danger)]/60 bg-[var(--status-danger)]/15 text-[var(--status-danger)]',
    bandClass: 'bg-[repeating-linear-gradient(45deg,rgba(251,113,133,0.35),rgba(251,113,133,0.35)_6px,transparent_6px,transparent_12px)]',
  };
}

export function MotionTimeline({ payload, playback, compact = false }: MotionTimelineProps) {
  const { t } = useTranslation();
  const duration = Math.max(100, playback.durationMs);

  const handleTrackKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const step = e.shiftKey ? 500 : 150;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      playback.seek(playback.currentTimeMs + step);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      playback.seek(playback.currentTimeMs - step);
    } else if (e.key === 'Home') {
      e.preventDefault();
      playback.seek(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      playback.seek(duration);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5 sm:p-4">
      {/* Header: Title + Playback Speed */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          {t('viz.timelineLabel')}
        </span>

        <div className="flex items-center gap-1" role="group" aria-label={t('viz.speed')}>
          {SPEED_OPTIONS.map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => playback.setPlaybackRate(rate)}
              aria-pressed={playback.playbackRate === rate}
              className={cn(
                'rounded-lg border px-2 py-0.5 font-mono text-xs font-bold cursor-pointer',
                playback.playbackRate === rate
                  ? 'border-transparent bg-[var(--accent)] text-[var(--on-accent)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
              )}
            >
              {rate}x
            </button>
          ))}
        </div>
      </div>

      {/* Visual Interval Track + Scrubber + Markers */}
      <div className="relative space-y-2">
        <div className="relative h-6 w-full overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
          {payload.evidenceMarkers.map((marker) => {
            const leftPct = Math.max(0, Math.min(100, (marker.startMs / duration) * 100));
            const widthPct = Math.max(3, Math.min(100 - leftPct, ((marker.endMs - marker.startMs) / duration) * 100));
            const meta = getStatusBadge(marker.status);
            const isSelected = playback.selectedEvidenceId === marker.id;
            return (
              <button
                key={marker.id}
                type="button"
                onClick={() => playback.selectEvidence(marker)}
                title={t(marker.phaseKey, { defaultValue: marker.fallbackLabel })}
                aria-label={`${t(marker.phaseKey, { defaultValue: marker.fallbackLabel })} (${(
                  marker.timestampMs / 1000
                ).toFixed(1)}s)`}
                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                className={cn(
                  'absolute inset-y-0 cursor-pointer transition-opacity',
                  meta.bandClass,
                  isSelected && 'ring-2 ring-inset ring-[var(--accent)]'
                )}
              />
            );
          })}
          {/* Playhead line */}
          <div
            aria-hidden="true"
            style={{ left: `${Math.min(100, (playback.currentTimeMs / duration) * 100)}%` }}
            className="pointer-events-none absolute inset-y-0 w-0.5 bg-[var(--accent)]"
          />
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor={`timeline-scrub-${payload.sessionId}`} className="sr-only">
            {t('viz.timelineLabel')}
          </label>
          <input
            id={`timeline-scrub-${payload.sessionId}`}
            type="range"
            min={0}
            max={duration}
            step={50}
            value={Math.round(playback.currentTimeMs)}
            onChange={(e) => {
              playback.pause();
              playback.seek(Number(e.target.value));
            }}
            onKeyDown={handleTrackKeyDown}
            className="h-2 w-full cursor-pointer accent-[var(--accent)]"
          />
          <span className="shrink-0 font-mono text-xs font-bold text-[var(--text)]">
            {(playback.currentTimeMs / 1000).toFixed(1)}s
          </span>
        </div>
      </div>

      {/* Accessible Compact Event List below Timeline */}
      {payload.evidenceMarkers.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            {t('viz.eventsListHeading')}
          </p>
          <ul className={cn('space-y-1.5', compact && 'grid grid-cols-1 gap-1.5 space-y-0 sm:grid-cols-2')}>
            {payload.evidenceMarkers.map((marker) => {
              const meta = getStatusBadge(marker.status);
              const Icon = meta.icon;
              const isSelected = playback.selectedEvidenceId === marker.id;
              return (
                <li key={marker.id}>
                  <button
                    type="button"
                    onClick={() => playback.selectEvidence(marker)}
                    aria-pressed={isSelected}
                    data-testid={`timeline-marker-${marker.id}`}
                    className={cn(
                      'flex w-full items-start justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors cursor-pointer',
                      isSelected
                        ? 'border-[var(--accent)] bg-[var(--surface)] ring-1 ring-[var(--accent)]'
                        : 'border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface)]'
                    )}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-bold',
                            meta.pillClass
                          )}
                        >
                          <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>
                            {t(marker.phaseKey, { defaultValue: marker.fallbackLabel })}
                          </span>
                        </span>
                      </div>
                      {!compact && (
                        <p className="text-[11px] leading-snug text-[var(--text-muted)]">
                          {translateReasonCode(t, marker.reasonCode)}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 font-mono text-[11px] font-bold text-[var(--text-muted)]">
                      {(marker.timestampMs / 1000).toFixed(1)}s
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

