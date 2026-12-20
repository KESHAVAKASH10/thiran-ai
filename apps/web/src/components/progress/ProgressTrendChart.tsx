import { useMemo, useState } from 'react';
import { AlertTriangle, TrendingUp } from 'lucide-react';
import { KHELO_INDIA_TESTS, type BatteryResultEntry } from '@/lib/kheloIndiaBattery';
import { cn } from '@/lib/cn';

interface ProgressTrendChartProps {
  entries: BatteryResultEntry[];
}

export function ProgressTrendChart({ entries }: ProgressTrendChartProps) {
  const [rangeMonths, setRangeMonths] = useState<3 | 6 | 12>(12);
  const [selectedTest, setSelectedTest] = useState<string>('all');

  const cutoff = Date.now() - rangeMonths * 30 * 24 * 60 * 60 * 1000;

  const filtered = useMemo(
    () =>
      entries
        .filter((e) => {
          const ts = new Date(e.createdAt).getTime();
          if (!Number.isNaN(ts) && ts < cutoff) return false;
          if (selectedTest !== 'all' && e.testId !== selectedTest) return false;
          return true;
        })
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    [entries, cutoff, selectedTest]
  );

  const distinctTests = new Set(filtered.map((e) => e.testId)).size;
  const distinctConditions = new Set(filtered.map((e) => e.conditionsNote.trim().toLowerCase()).filter(Boolean)).size;
  const notLikeForLike = distinctTests > 1 || distinctConditions > 1;

  const w = 640;
  const h = 190;
  const pad = 28;
  const points = filtered.map((e, idx) => {
    const x =
      filtered.length <= 1
        ? w / 2
        : pad + (idx / (filtered.length - 1)) * (w - pad * 2);
    const y = h - pad - (e.percentile / 100) * (h - pad * 2);
    return { x, y, entry: e };
  });
  const pathD = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  return (
    <section
      data-testid="progress-trend-chart"
      className="space-y-4 rounded-3xl border border-[#CBB8F4] bg-gradient-to-br from-[#FFFFFF] via-[#F7F4FF] to-[#EEF9F5] p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display-heading flex items-center gap-2 text-lg font-extrabold text-[#1E1B4B]">
            <TrendingUp className="h-5 w-5 text-[#0F766E]" aria-hidden="true" />
            <span>Progress Trend ({rangeMonths} Months)</span>
          </h2>
          <p className="text-xs text-[#475569]">
            Tracks age/gender reference percentile across recorded official battery tests.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedTest}
            onChange={(e) => setSelectedTest(e.target.value)}
            aria-label="Filter trend chart test"
            className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-bold text-[#0F172A]"
          >
            <option value="all">All tests</option>
            {KHELO_INDIA_TESTS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
          <div className="inline-flex rounded-xl border border-[#CBD5E1] bg-white p-0.5">
            {([3, 6, 12] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setRangeMonths(m)}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer',
                  rangeMonths === m ? 'bg-[#0F766E] text-white' : 'text-[#334155]'
                )}
              >
                {m}M
              </button>
            ))}
          </div>
        </div>
      </div>

      {notLikeForLike && (
        <div
          data-testid="trend-mixed-warning"
          className="flex items-start gap-2 rounded-xl border border-[#F59E0B]/55 bg-[#FFFBEB] px-3.5 py-2 text-xs text-[#92400E]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
          <span>
            Not strictly like-for-like:{' '}
            {distinctTests > 1 ? 'multiple test types combined. ' : ''}
            {distinctConditions > 1 ? 'testing conditions differed across dates (e.g. indoor vs outdoor).' : ''}
          </span>
        </div>
      )}

      {points.length === 0 ? (
        <p className="py-8 text-center text-xs text-[#64748B]">
          No battery entries in this {rangeMonths}-month range yet.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${w} ${h}`} className="h-48 w-full min-w-[300px]" role="img" aria-label="Athlete progress trend chart">
            {[0, 25, 50, 75, 100].map((pct) => {
              const y = h - pad - (pct / 100) * (h - pad * 2);
              return (
                <g key={pct}>
                  <line x1={pad} y1={y} x2={w - pad} y2={y} stroke="#CBD5E1" strokeDasharray="4 4" />
                  <text x={4} y={y + 4} fontSize="10" fill="#64748B">{pct}</text>
                </g>
              );
            })}
            {pathD && (
              <path d={pathD} fill="none" stroke="#0F766E" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            )}
            {points.map((p) => (
              <g key={p.entry.id}>
                <circle cx={p.x} cy={p.y} r="5.5" fill="#BE123C" stroke="#FFFFFF" strokeWidth="2" />
                <title>
                  {p.entry.testId}: {p.entry.value} {p.entry.unit} ({p.entry.percentile}th pct)
                </title>
              </g>
            ))}
          </svg>
        </div>
      )}
    </section>
  );
}
