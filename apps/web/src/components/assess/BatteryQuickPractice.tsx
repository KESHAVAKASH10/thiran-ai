import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Award, CheckCircle2, Play, RotateCcw, Square, Timer } from 'lucide-react';
import {
  KHELO_INDIA_TESTS,
  computeTestPercentile,
  type BatteryTestId,
} from '@/lib/kheloIndiaBattery';
import { saveOfflineScore } from '@/adapters/offlineScoreDb';
import { CelebrationCard } from '@/components/assess/CelebrationCard';
import { useAppContext } from '@/context/AppContext';
import { workspaceStore } from '@/lib/workspaceStore';
import { cn } from '@/lib/cn';

function fmt(ms: number): string {
  const s = ms / 1000;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  const t = Math.floor((s * 10) % 10);
  return m > 0 ? `${m}:${String(sec).padStart(2, '0')}.${t}` : `${sec}.${t}s`;
}

/**
 * Interactive practice panel directly inside /assess for Plate Tapping, Sit & Reach,
 * Partial Curl-Up, 50m Dash, 600m Run/Walk, BMI, Flamingo Balance, and Para seated drills.
 */
export function BatteryQuickPractice() {
  const navigate = useNavigate();
  const { effectiveReducedMotion } = useAppContext();
  const [searchParams] = useSearchParams();
  const batteryParam = searchParams.get('battery') as BatteryTestId | null;
  const [selectedId, setSelectedId] = useState<BatteryTestId>(
    batteryParam && KHELO_INDIA_TESTS.some((t) => t.id === batteryParam)
      ? batteryParam
      : 'plate_tapping'
  );
  useEffect(() => {
    if (batteryParam && KHELO_INDIA_TESTS.some((t) => t.id === batteryParam)) {
      setSelectedId(batteryParam);
    }
  }, [batteryParam]);
  const [lastSaved, setLastSaved] = useState('');
  const [celebration, setCelebration] = useState<{
    open: boolean;
    exerciseName: string;
    goalReps: number;
    validReps: number;
    durationMs: number;
  }>({ open: false, exerciseName: '', goalReps: 1, validReps: 1, durationMs: 0 });
  const practiceStartRef = useRef<number>(Date.now());

  // Plate tapping state (25 alternating cycles = 50 taps)
  const [lastSide, setLastSide] = useState<'A' | 'B' | null>(null);
  const [taps, setTaps] = useState(0);
  const [tapStart, setTapStart] = useState<number | null>(null);
  const [tapMs, setTapMs] = useState(0);

  // Stopwatch state
  const [running, setRunning] = useState(false);
  const [swMs, setSwMs] = useState(0);
  const timerRef = useRef<number | null>(null);
  const startRef = useRef(0);

  // Counter / Manual / BMI state
  const [count, setCount] = useState(0);
  const [manualVal, setManualVal] = useState('22');
  const [heightCm, setHeightCm] = useState('160');
  const [weightKg, setWeightKg] = useState('50');

  const spec = KHELO_INDIA_TESTS.find((t) => t.id === selectedId) ?? KHELO_INDIA_TESTS[0];

  useEffect(() => {
    if (!running) return;
    startRef.current = performance.now() - swMs;
    timerRef.current = window.setInterval(() => setSwMs(performance.now() - startRef.current), 50);
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, [running]);

  const recordPractice = (val: number, unit: string, overrideDurationMs?: number, overrideReps?: number) => {
    const norm = computeTestPercentile(spec.id, val, 14, 'male');
    const nowIso = new Date().toISOString();
    workspaceStore.addBatteryResult({
      id: `ap-${Date.now()}`,
      athleteId: 'local-practice',
      athleteName: 'Practice Session',
      district: 'Local',
      testId: spec.id,
      value: Math.round(val * 100) / 100,
      unit,
      ageYears: 14,
      gender: 'male',
      verifiedReference: true,
      conditionsNote: 'Assess workspace practice',
      percentile: norm.percentile,
      band: norm.band,
      isPara: spec.isPara,
      createdAt: nowIso,
    });
    void saveOfflineScore({
      id: `ap-off-${Date.now()}`,
      athleteId: 'local-practice',
      athleteName: 'Practice Session',
      district: 'Local',
      sportId: spec.id,
      ruleMode: 'practice',
      validReps: Math.round(val),
      invalidReps: 0,
      durationMs: Math.round(val * 1000),
      integrityScore: 95,
      source: 'live',
      synced: false,
      createdAt: nowIso,
    }).catch(() => {});
    const cleanVal = Math.round(val * 100) / 100;
    setLastSaved(
      `Saved ${spec.title}: ${cleanVal} ${unit} (${norm.percentile}th percentile · ${norm.band})`
    );
    const displayReps = overrideReps ?? Math.max(1, Math.round(cleanVal));
    setCelebration({
      open: true,
      exerciseName: `${spec.title} (${cleanVal} ${unit} · ${norm.percentile}th percentile)`,
      goalReps: displayReps,
      validReps: displayReps,
      durationMs:
        overrideDurationMs ??
        (spec.measurementMode === 'stopwatch' && swMs > 0
          ? swMs
          : Math.max(1200, Date.now() - practiceStartRef.current)),
    });
    practiceStartRef.current = Date.now();
  };

  const handleTap = (side: 'A' | 'B') => {
    if (lastSide === side) return;
    const now = performance.now();
    if (taps === 0) {
      setTapStart(now);
      setTapMs(0);
    }
    const next = taps + 1;
    setLastSide(side);
    setTaps(next);
    if (tapStart !== null) setTapMs(now - tapStart);
    if (next >= 50 && tapStart !== null) {
      recordPractice((now - tapStart) / 1000, 's', now - tapStart, 25);
    }
  };

  const hM = Number(heightCm) / 100;
  const bmi = hM > 0 && Number(weightKg) > 0 ? Math.round((Number(weightKg) / (hM * hM)) * 10) / 10 : 0;

  return (
    <section
      data-testid="assess-battery-practice"
      aria-label="Practice Plate Tapping and Fitness Battery Drills"
      className="thiran-battery-arena-bg space-y-4 rounded-3xl border border-[#C6F36C]/30 p-4 text-white shadow-xl sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-[#C6F36C]" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-extrabold text-white">
              Practice Official Fitness Battery Exercises (In-Workspace)
            </h2>
            <p className="text-[11px] text-[#B9C8E4]">
              Plate Tapping, Sit &amp; Reach, Partial Curl-Up, 50m Dash, 600m Run/Walk, BMI, Flamingo Balance &amp; Para seated tests.
            </p>
          </div>
        </div>
      </div>

      {/* Exercise selector pills */}
      <div className="flex flex-wrap gap-1.5">
        {KHELO_INDIA_TESTS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setSelectedId(item.id);
              setRunning(false);
              setSwMs(0);
              setCount(0);
              setTaps(0);
              setLastSide(null);
              setTapStart(null);
              setTapMs(0);
              setLastSaved('');
              practiceStartRef.current = Date.now();
            }}
            data-testid={`assess-battery-pill-${item.id}`}
            className={cn(
              'rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer',
              selectedId === item.id
                ? 'border-transparent bg-[#C6F36C] text-[#09111F]'
                : 'border-white/20 bg-white/10 text-white hover:border-[#C6F36C]/60'
            )}
          >
            {item.title}
          </button>
        ))}
      </div>

      <div className="space-y-3 rounded-2xl border border-white/15 bg-[#0C1526]/85 p-4 text-white backdrop-blur-lg">
        <div>
          <h3 className="text-sm font-extrabold text-white">{spec.title}</h3>
          <p className="text-xs text-[#C6D5EA]">{spec.description}</p>
        </div>

        {spec.measurementMode === 'tap' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between font-mono text-xs font-bold">
              <span className="text-[#C6F36C]">
                Taps: {taps} / 50 ({Math.floor(taps / 2)} / 25 cycles)
              </span>
              <span className="text-[#FDE047]">{fmt(tapMs)}</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                data-testid="assess-plate-tap-a"
                onClick={() => handleTap('A')}
                className={cn(
                  'h-24 rounded-2xl border-2 text-xl font-extrabold transition-transform active:scale-95 cursor-pointer',
                  lastSide === 'B' || lastSide === null
                    ? 'border-[#C6F36C] bg-[#C6F36C]/25 text-white'
                    : 'border-white/20 bg-white/10 text-white/60'
                )}
              >
                TAP A
              </button>
              <button
                type="button"
                data-testid="assess-plate-tap-b"
                onClick={() => handleTap('B')}
                className={cn(
                  'h-24 rounded-2xl border-2 text-xl font-extrabold transition-transform active:scale-95 cursor-pointer',
                  lastSide === 'A'
                    ? 'border-[#38BDF8] bg-[#38BDF8]/25 text-white'
                    : 'border-white/20 bg-white/10 text-white/60'
                )}
              >
                TAP B
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setTaps(0);
                setLastSide(null);
                setTapStart(null);
                setTapMs(0);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        )}

        {spec.measurementMode === 'stopwatch' && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-3xl font-extrabold text-[#C6F36C]">{fmt(swMs)}</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#C6F36C] px-4 py-2 text-xs font-extrabold text-[#09111F] cursor-pointer"
              >
                {running ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{running ? 'Stop' : 'Start'}</span>
              </button>
              <button
                type="button"
                onClick={() => { setRunning(false); setSwMs(0); }}
                className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                disabled={swMs <= 0}
                onClick={() => recordPractice(swMs / 1000, spec.unit)}
                className="inline-flex items-center gap-1 rounded-xl bg-[#38BDF8] px-4 py-2 text-xs font-extrabold text-[#082032] disabled:opacity-45 cursor-pointer"
              >
                <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save Time</span>
              </button>
            </div>
          </div>
        )}

        {spec.measurementMode === 'counter' && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-3xl font-extrabold text-[#FDE047]">
              {count} <span className="text-sm text-[#B9C8E4]">{spec.unit}</span>
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCount((v) => v + 1)}
                className="rounded-xl bg-[#C6F36C] px-4 py-2 text-xs font-extrabold text-[#09111F] cursor-pointer"
              >
                +1 {spec.unit}
              </button>
              <button
                type="button"
                onClick={() => setCount((v) => Math.max(0, v - 1))}
                className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold text-white cursor-pointer"
              >
                -1
              </button>
              <button
                type="button"
                onClick={() => recordPractice(count, spec.unit)}
                className="rounded-xl bg-[#38BDF8] px-4 py-2 text-xs font-extrabold text-[#082032] cursor-pointer"
              >
                Save Score
              </button>
            </div>
          </div>
        )}

        {spec.measurementMode === 'bmi' && (
          <div className="flex flex-wrap items-end gap-2.5">
            <label className="text-xs text-[#C6D5EA]">
              Height (cm)
              <input
                type="number"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="mt-1 block w-28 rounded-lg border border-white/20 bg-black/40 px-2.5 py-1.5 font-mono text-sm text-white"
              />
            </label>
            <label className="text-xs text-[#C6D5EA]">
              Weight (kg)
              <input
                type="number"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="mt-1 block w-28 rounded-lg border border-white/20 bg-black/40 px-2.5 py-1.5 font-mono text-sm text-white"
              />
            </label>
            <button
              type="button"
              onClick={() => bmi > 0 && recordPractice(bmi, 'kg/m²')}
              className="rounded-xl bg-[#C6F36C] px-4 py-2 text-xs font-extrabold text-[#09111F] cursor-pointer"
            >
              Save BMI {bmi || '—'}
            </button>
          </div>
        )}

        {spec.measurementMode === 'manual_or_camera' && (
          <div className="flex flex-wrap items-end gap-2.5">
            <label className="text-xs text-[#C6D5EA]">
              Value ({spec.unit})
              <input
                type="number"
                step="0.1"
                value={manualVal}
                onChange={(e) => setManualVal(e.target.value)}
                className="mt-1 block w-32 rounded-lg border border-white/20 bg-black/40 px-2.5 py-1.5 font-mono text-sm text-white"
              />
            </label>
            <button
              type="button"
              onClick={() => recordPractice(Number(manualVal) || 0, spec.unit)}
              className="rounded-xl bg-[#C6F36C] px-4 py-2 text-xs font-extrabold text-[#09111F] cursor-pointer"
            >
              Save Practice Score
            </button>
          </div>
        )}

        {lastSaved && (
          <p className="flex items-center gap-1.5 text-xs font-bold text-[#6EE7B7]">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lastSaved}</span>
          </p>
        )}
      </div>

      {/* Bursting crackers & rockets celebration when finishing any practice battery exercise */}
      <CelebrationCard
        open={celebration.open}
        exerciseName={celebration.exerciseName}
        goalReps={celebration.goalReps}
        validReps={celebration.validReps}
        durationMs={celebration.durationMs}
        ruleMode="practice"
        reducedMotion={effectiveReducedMotion}
        mode="goal"
        onContinue={() => setCelebration((c) => ({ ...c, open: false }))}
        onFinishAndViewProgress={() => {
          setCelebration((c) => ({ ...c, open: false }));
          navigate('/progress');
        }}
        onClose={() => setCelebration((c) => ({ ...c, open: false }))}
      />
    </section>
  );
}
