import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Ruler, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { LandmarkFrame } from '@thiran/contracts';
import { evaluateAssessmentIntegrity, type CalibrationConfig } from '@/lib/integrityChecks';
import { cn } from '@/lib/cn';

interface IntegrityCalibrationPanelProps {
  frames: LandmarkFrame[];
  subjectCount?: number;
  sportId: string;
  source: 'live' | 'sample';
}

export function IntegrityCalibrationPanel({
  frames,
  subjectCount,
  sportId,
  source,
}: IntegrityCalibrationPanelProps) {
  const [knownHeightCm, setKnownHeightCm] = useState<string>('100');
  const [markerPixelHeight, setMarkerPixelHeight] = useState<string>('240');

  const calibration: CalibrationConfig | null = useMemo(() => {
    const cm = Number(knownHeightCm);
    const px = Number(markerPixelHeight);
    if (!Number.isFinite(cm) || !Number.isFinite(px) || cm <= 0 || px <= 0) return null;
    return { knownHeightCm: cm, markerPixelHeight: px };
  }, [knownHeightCm, markerPixelHeight]);

  const requireCalibration = sportId === 'vertical_jump' || sportId === 'flamingo';

  const report = useMemo(
    () =>
      evaluateAssessmentIntegrity({
        frames,
        subjectCount,
        calibration,
        requireCalibration,
      }),
    [frames, subjectCount, calibration, requireCalibration]
  );

  return (
    <section
      data-testid="integrity-calibration-panel"
      aria-label="Anti-cheating integrity and calibration checks"
      className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck
            className={cn(
              'h-5 w-5',
              report.passed ? 'text-[var(--status-positive)]' : 'text-[var(--status-warning)]'
            )}
            aria-hidden="true"
          />
          <div>
            <h2 className="text-sm font-extrabold text-[var(--text)]">
              Anti-Cheating Integrity &amp; Calibration ({source === 'live' ? 'Real Input' : 'Sample Input'})
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Single-person check, monotonic timestamps, pose-visibility gap detection &amp; reference marker calibration.
            </p>
          </div>
        </div>

        <span
          data-testid="integrity-score-badge"
          className={cn(
            'rounded-full border px-3 py-1 font-mono text-xs font-extrabold',
            report.passed
              ? 'border-[var(--status-positive)]/50 bg-[var(--status-positive)]/15 text-[var(--status-positive)]'
              : 'border-[var(--status-danger)]/50 bg-[var(--status-danger)]/15 text-[var(--status-danger)]'
          )}
        >
          Integrity {report.score}/100 · {report.passed ? 'Verified' : 'Flagged'}
        </span>
      </div>

      {/* Calibration Object Inputs (known-height cone / tape / stick) */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5 sm:grid-cols-3 sm:items-end">
        <div>
          <label
            htmlFor="cal-height-cm"
            className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]"
          >
            <Ruler className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>Reference height (cm)</span>
          </label>
          <input
            id="cal-height-cm"
            type="number"
            min={10}
            max={300}
            value={knownHeightCm}
            onChange={(e) => setKnownHeightCm(e.target.value)}
            data-testid="calibration-height-cm"
            className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 font-mono text-sm text-[var(--text)]"
          />
        </div>

        <div>
          <label
            htmlFor="cal-marker-px"
            className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]"
          >
            Marker pixel height (px)
          </label>
          <input
            id="cal-marker-px"
            type="number"
            min={10}
            max={2000}
            value={markerPixelHeight}
            onChange={(e) => setMarkerPixelHeight(e.target.value)}
            data-testid="calibration-marker-px"
            className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 font-mono text-sm text-[var(--text)]"
          />
        </div>

        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs">
          <span className="block text-[10px] font-bold uppercase text-[var(--text-muted)]">
            Scale &amp; Vertical Displacement
          </span>
          <span className="font-mono font-extrabold text-[var(--accent)]" data-testid="calibration-output">
            {report.pixelsPerCm ? `${report.pixelsPerCm} px/cm` : 'Uncalibrated'}
            {report.calibratedJumpCm !== null ? ` · ${report.calibratedJumpCm} cm` : ''}
          </span>
        </div>
      </div>

      {/* Flag Checklist */}
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {report.flags.map((flag) => (
          <li
            key={flag.code}
            className={cn(
              'flex items-start gap-2 rounded-xl border px-3 py-2 text-xs',
              flag.status === 'pass'
                ? 'border-[var(--status-positive)]/35 bg-[var(--status-positive)]/10 text-[var(--text)]'
                : flag.status === 'warn'
                  ? 'border-[var(--status-warning)]/40 bg-[var(--status-warning)]/10 text-[var(--text)]'
                  : 'border-[var(--status-danger)]/45 bg-[var(--status-danger)]/12 text-[var(--text)]'
            )}
          >
            {flag.status === 'pass' ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--status-positive)]" aria-hidden="true" />
            ) : flag.status === 'warn' ? (
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--status-warning)]" aria-hidden="true" />
            ) : (
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--status-danger)]" aria-hidden="true" />
            )}
            <span>
              <strong className="font-bold">{flag.code}:</strong> {flag.detail}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
