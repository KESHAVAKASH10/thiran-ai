import { useMemo } from 'react';
import type { LandmarkFrame } from '@thiran/contracts';
import { SKELETON_EDGES } from '@/adapters/sampleData';

interface LandmarkCanvas2DProps {
  frame: LandmarkFrame;
  highlightedJoints?: string[];
  showFramingGuide?: boolean;
  caption?: string;
  compact?: boolean;
}

export function LandmarkCanvas2D({
  frame,
  highlightedJoints = [],
  showFramingGuide = false,
  caption,
  compact = false,
}: LandmarkCanvas2DProps) {
  const pointMap = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    for (const pt of frame.landmarks) {
      map.set(pt.name, { x: pt.x * 320, y: pt.y * 220 });
    }
    return map;
  }, [frame]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[#0A1320] text-[#F4F7FC] ${
        compact ? 'h-56' : 'h-64 sm:h-72'
      }`}
    >
      <svg
        viewBox="0 0 320 220"
        className="h-full w-full"
        role="img"
        aria-label={caption ?? '2D movement landmark overlay'}
      >
        {/* Subtle ground & posture grid */}
        <defs>
          <pattern id="thiran-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(184,199,224,0.12)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="320" height="220" fill="url(#thiran-grid)" />

        {/* Ground line */}
        <line x1="16" y1="196" x2="304" y2="196" stroke="rgba(198,243,108,0.35)" strokeWidth="2" />

        {/* Camera framing guide brackets */}
        {showFramingGuide && (
          <g stroke="#C6F36C" strokeWidth="2" fill="none" strokeDasharray="6 4">
            <rect x="44" y="18" width="232" height="184" rx="14" />
            <ellipse cx="160" cy="48" rx="14" ry="16" strokeDasharray="3 3" opacity="0.7" />
          </g>
        )}

        {/* Skeleton bones */}
        {SKELETON_EDGES.map(([from, to]) => {
          const p1 = pointMap.get(from);
          const p2 = pointMap.get(to);
          if (!p1 || !p2) return null;
          const highlighted =
            highlightedJoints.includes(from) || highlightedJoints.includes(to);
          return (
            <line
              key={`${from}-${to}`}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={highlighted ? '#C6F36C' : '#E2E8F0'}
              strokeWidth={highlighted ? 4 : 3}
              strokeLinecap="round"
            />
          );
        })}

        {/* Joint keypoints */}
        {frame.landmarks.map((pt) => {
          const pos = pointMap.get(pt.name);
          if (!pos) return null;
          const highlighted = highlightedJoints.includes(pt.name);
          return (
            <circle
              key={pt.name}
              cx={pos.x}
              cy={pos.y}
              r={highlighted ? 6 : 4.2}
              fill={highlighted ? '#C6F36C' : '#A8E6BC'}
              stroke="#0A1320"
              strokeWidth="1.5"
            />
          );
        })}
      </svg>

      {caption && (
        <div className="pointer-events-none absolute inset-x-3 bottom-2.5 flex items-center justify-between gap-2 rounded-lg bg-black/65 px-3 py-1.5 text-xs text-white">
          <span>{caption}</span>
          <span className="font-mono text-[#C6F36C]">{(frame.timestampMs / 1000).toFixed(1)}s</span>
        </div>
      )}
    </div>
  );
}
