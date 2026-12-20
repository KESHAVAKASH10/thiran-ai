import { Download, SkipBack, SkipForward } from 'lucide-react';
import type { LandmarkFrame, ObservationItem } from '@thiran/contracts';
import { SKELETON_EDGES } from '@/adapters/sampleData';
import { cn } from '@/lib/cn';

interface VideoReviewToolbarProps {
  frames: LandmarkFrame[];
  frameIndex: number;
  playbackRate: number;
  observations: ObservationItem[];
  onStepFrame: (delta: number) => void;
  onChangeRate: (rate: number) => void;
}

/**
 * Coach Video Review Tools: slow motion (0.25x / 0.5x / 1x),
 * ±1 frame stepping, and annotated skeleton + mistake marker export.
 */
export function VideoReviewToolbar({
  frames,
  frameIndex,
  playbackRate,
  observations,
  onStepFrame,
  onChangeRate,
}: VideoReviewToolbarProps) {
  const handleExportAnnotated = () => {
    const frame = frames[frameIndex] ?? frames[0];
    if (!frame) return;
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 420;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#09111E';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw subtle grid
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    for (let x = 0; x < 640; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 420); ctx.stroke();
    }

    const ptMap = new Map<string, { x: number; y: number }>();
    for (const pt of frame.landmarks) {
      ptMap.set(pt.name, { x: pt.x * 640, y: pt.y * 360 + 20 });
    }

    ctx.strokeStyle = '#C6F36C';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const [a, b] of SKELETON_EDGES) {
      const p1 = ptMap.get(a);
      const p2 = ptMap.get(b);
      if (!p1 || !p2) continue;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
    for (const p of ptMap.values()) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Header & Mistake marker overlay
    ctx.fillStyle = '#C6F36C';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`Thiran AI Annotated Review · Frame ${frameIndex + 1}/${frames.length} (${(frame.timestampMs / 1000).toFixed(2)}s)`, 16, 26);

    const flagged = observations.filter((o) => o.severity === 'caution');
    ctx.fillStyle = flagged.length ? '#FCA5A5' : '#86EFAC';
    ctx.font = '12px sans-serif';
    const note = flagged.length
      ? `Flagged mistake: ${flagged[0].fallbackSummary.slice(0, 74)}`
      : 'No form mistakes flagged at this timestamp.';
    ctx.fillText(note, 16, 404);

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `thiran-review-frame-${frameIndex + 1}.png`;
    a.click();
  };

  return (
    <div
      data-testid="video-review-toolbar"
      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-xs"
    >
      <div className="flex items-center gap-1.5">
        <span className="font-bold text-[var(--text-muted)]">Slow-Mo:</span>
        {[0.25, 0.5, 1].map((rate) => (
          <button
            key={rate}
            type="button"
            onClick={() => onChangeRate(rate)}
            className={cn(
              'rounded-lg px-2 py-1 font-mono font-bold cursor-pointer',
              playbackRate === rate
                ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]'
            )}
          >
            {rate}x
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onStepFrame(-1)}
          aria-label="Step back one frame"
          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-semibold text-[var(--text)] cursor-pointer"
        >
          <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
          <span>-1f</span>
        </button>
        <span className="font-mono text-[var(--text-muted)]">
          {frameIndex + 1}/{Math.max(1, frames.length)}
        </span>
        <button
          type="button"
          onClick={() => onStepFrame(1)}
          aria-label="Step forward one frame"
          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-semibold text-[var(--text)] cursor-pointer"
        >
          <span>+1f</span>
          <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        onClick={handleExportAnnotated}
        data-testid="export-annotated-frame"
        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent)]/60 bg-[var(--accent)]/15 px-3 py-1 font-bold text-[var(--accent)] hover:bg-[var(--accent)]/25 cursor-pointer"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Export Annotated Frame</span>
      </button>
    </div>
  );
}
