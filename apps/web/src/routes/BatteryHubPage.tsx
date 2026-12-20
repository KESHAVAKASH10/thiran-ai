import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Accessibility,
  Activity,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Play,
  RotateCcw,
  Square,
  Timer,
} from 'lucide-react';
import {
  KHELO_INDIA_TESTS,
  computeTestPercentile,
  generateWeeklyPlanFromResults,
  type AthleteGender,
  type BatteryResultEntry,
  type BatteryTestId,
} from '@/lib/kheloIndiaBattery';
import { saveOfflineScore } from '@/adapters/offlineScoreDb';
import { CelebrationCard } from '@/components/assess/CelebrationCard';
import { useAppContext } from '@/context/AppContext';
import { workspaceStore } from '@/lib/workspaceStore';
import { cn } from '@/lib/cn';

function formatClock(ms: number): string {
  const s = ms / 1000;
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const tenths = Math.floor((s * 10) % 10);
  return mins > 0
    ? `${mins}:${String(secs).padStart(2, '0')}.${tenths}`
    : `${secs}.${tenths}s`;
}

export default function BatteryHubPage() {
  const navigate = useNavigate();
  const { effectiveReducedMotion } = useAppContext();
  const [tab, setTab] = useState<'official' | 'para' | 'plan'>('official');
  const [selectedTestId, setSelectedTestId] = useState<BatteryTestId>('plate_tapping');
  const [athleteName, setAthleteName] = useState('Karthik M.');
  const [district, setDistrict] = useState('Chennai');
  const [ageYears, setAgeYears] = useState(14);
  const [gender, setGender] = useState<AthleteGender>('male');
  const [verifiedRef, setVerifiedRef] = useState(true);
  const [conditionsNote, setConditionsNote] = useState('School ground (shaded)');
  const [results, setResults] = useState<BatteryResultEntry[]>(() =>
    workspaceStore.getBatteryResults()
  );
  const [savedBanner, setSavedBanner] = useState('');
  const [celebration, setCelebration] = useState<{
    open: boolean;
    exerciseName: string;
    goalReps: number;
    validReps: number;
    durationMs: number;
  }>({ open: false, exerciseName: '', goalReps: 1, validReps: 1, durationMs: 0 });
  const exerciseStartRef = useRef<number>(Date.now());

  // BMI state
  const [heightCm, setHeightCm] = useState('160');
  const [weightKg, setWeightKg] = useState('50');

  // Plate tapping (25 full cycles = 50 alternating taps)
  const [lastPlate, setLastPlate] = useState<'A' | 'B' | null>(null);
  const [tapCount, setTapCount] = useState(0);
  const [tapStartTs, setTapStartTs] = useState<number | null>(null);
  const [tapElapsedMs, setTapElapsedMs] = useState(0);

  // Stopwatch state (50m dash, 600m run/walk, para 100m)
  const [swRunning, setSwRunning] = useState(false);
  const [swMs, setSwMs] = useState(0);
  const swRef = useRef<number | null>(null);
  const swStartRef = useRef(0);

  // Counter state (partial curl-up, flamingo falls, seated arm curl)
  const [counterVal, setCounterVal] = useState(0);
  const [manualVal, setManualVal] = useState('22');

  const testSpec =
    KHELO_INDIA_TESTS.find((t) => t.id === selectedTestId) ?? KHELO_INDIA_TESTS[0];

  useEffect(() => {
    if (!swRunning) return;
    swStartRef.current = performance.now() - swMs;
    swRef.current = window.setInterval(() => {
      setSwMs(performance.now() - swStartRef.current);
    }, 50);
    return () => {
      if (swRef.current !== null) window.clearInterval(swRef.current);
    };
  }, [swRunning]);

  const handlePlateTap = (side: 'A' | 'B') => {
    const now = performance.now();
    if (lastPlate === side) return; // enforce alternating A <-> B
    if (tapCount === 0) {
      setTapStartTs(now);
      setTapElapsedMs(0);
    }
    const nextCount = tapCount + 1;
    setLastPlate(side);
    setTapCount(nextCount);
    if (tapStartTs !== null) {
      setTapElapsedMs(now - tapStartTs);
    }
    if (nextCount >= 50 && tapStartTs !== null) {
      const secs = Math.round(((now - tapStartTs) / 1000) * 100) / 100;
      const elapsed = now - tapStartTs;
      setTapElapsedMs(elapsed);
      saveResult('plate_tapping', secs, 's', elapsed, 25);
    }
  };

  const resetPlateTap = () => {
    setLastPlate(null);
    setTapCount(0);
    setTapStartTs(null);
    setTapElapsedMs(0);
  };

  const saveResult = (
    testId: BatteryTestId,
    value: number,
    unit: string,
    overrideDurationMs?: number,
    overrideReps?: number
  ) => {
    const spec = KHELO_INDIA_TESTS.find((t) => t.id === testId)!;
    const norm = computeTestPercentile(testId, value, ageYears, gender);
    const entry: BatteryResultEntry = {
      id: `bat-${Date.now()}`,
      athleteId: athleteName.toLowerCase().replace(/[^a-z0-9]/g, '-') || 'athlete',
      athleteName: athleteName.trim() || 'Athlete',
      district: district.trim() || 'Chennai',
      testId,
      value: Math.round(value * 100) / 100,
      unit,
      ageYears,
      gender,
      verifiedReference: verifiedRef,
      conditionsNote,
      percentile: norm.percentile,
      band: norm.band,
      isPara: spec.isPara,
      createdAt: new Date().toISOString(),
    };
    const next = workspaceStore.addBatteryResult(entry);
    setResults(next);
    void saveOfflineScore({
      id: entry.id,
      athleteId: entry.athleteId,
      athleteName: entry.athleteName,
      district: entry.district,
      sportId: entry.testId,
      ruleMode: 'strict',
      validReps: Math.round(entry.value),
      invalidReps: 0,
      durationMs: Math.round(entry.value * 1000),
      integrityScore: verifiedRef ? 96 : 80,
      source: 'live',
      synced: false,
      createdAt: entry.createdAt,
    }).catch(() => {});
    setSavedBanner(
      `Saved ${spec.title}: ${entry.value} ${unit} — ${norm.percentile}th percentile (${norm.band})`
    );
    const finishedDuration =
      overrideDurationMs ??
      (spec.measurementMode === 'stopwatch' && swMs > 0
        ? swMs
        : Math.max(1200, Date.now() - exerciseStartRef.current));
    const displayReps = overrideReps ?? Math.max(1, Math.round(entry.value));
    setCelebration({
      open: true,
      exerciseName: `${spec.title} (${entry.value} ${unit} · ${norm.percentile}th percentile)`,
      goalReps: displayReps,
      validReps: displayReps,
      durationMs: finishedDuration,
    });
    exerciseStartRef.current = Date.now();
  };

  const bmiValue = useMemo(() => {
    const h = Number(heightCm) / 100;
    const w = Number(weightKg);
    if (!Number.isFinite(h) || !Number.isFinite(w) || h <= 0 || w <= 0) return null;
    return Math.round((w / (h * h)) * 10) / 10;
  }, [heightCm, weightKg]);

  const weeklyPlan = useMemo(
    () => generateWeeklyPlanFromResults(results),
    [results]
  );

  const visibleTests = KHELO_INDIA_TESTS.filter((t) =>
    tab === 'para' ? t.isPara : !t.isPara
  );

  return (
    <div
      data-testid="battery-hub-page"
      className="thiran-battery-arena-bg relative min-h-screen overflow-x-clip bg-[#060C17] px-4 py-8 text-white sm:px-6 sm:py-10"
    >
      {/* Stadium court & running-track architectural SVG sports background */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        className="pointer-events-none fixed inset-0 h-full w-full opacity-[0.18]"
        preserveAspectRatio="xMidYMid slice"
      >
        <circle cx="720" cy="450" r="190" fill="none" stroke="#C6F36C" strokeWidth="2" strokeDasharray="10 8" />
        <circle cx="720" cy="450" r="82" fill="none" stroke="#38BDF8" strokeWidth="1.5" />
        <line x1="720" y1="0" x2="720" y2="900" stroke="#94A3B8" strokeWidth="1.2" opacity="0.5" />
        <path d="M-40 760 Q720 560 1480 760" fill="none" stroke="#F5C451" strokeWidth="2" opacity="0.7" />
        <path d="M-40 815 Q720 615 1480 815" fill="none" stroke="#C6F36C" strokeWidth="1.8" opacity="0.55" />
        <path d="M-40 130 Q720 310 1480 130" fill="none" stroke="#38BDF8" strokeWidth="1.8" opacity="0.5" />
      </svg>

      <div className="relative z-10 mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col justify-between gap-4 rounded-3xl border border-[#C6F36C]/25 bg-[#0C1526]/80 p-6 shadow-[0_20px_50px_rgba(0,0,0,0.45)] backdrop-blur-xl md:flex-row md:items-end">
          <div className="space-y-2">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#6EE7B7]/45 bg-[#059669]/25 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#A7F3D0]">
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Official School &amp; Adaptive Fitness Battery</span>
            </p>
            <h1 className="font-display-heading text-2xl font-extrabold sm:text-3xl">
              Complete School Fitness Testing Hub
            </h1>
            <p className="max-w-2xl text-sm text-[#D6E6F5]">
              BMI, Plate Tapping, Sit &amp; Reach, Partial Curl-Up, 50m Dash, 600m Run/Walk, Flamingo Balance, plus Para &amp; Adaptive seated protocols with age/gender norms.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'official', label: 'Official Battery (7)' },
                { id: 'para', label: 'Para & Adaptive (4)' },
                { id: 'plan', label: 'Weekly Plan' },
              ] as const
            ).map((tItem) => (
              <button
                key={tItem.id}
                type="button"
                onClick={() => {
                  setTab(tItem.id);
                  if (tItem.id === 'para') setSelectedTestId('seated_chest_pass');
                  if (tItem.id === 'official') setSelectedTestId('plate_tapping');
                }}
                className={cn(
                  'rounded-xl px-4 py-2 text-xs font-extrabold transition-all cursor-pointer',
                  tab === tItem.id
                    ? 'bg-[#C6F36C] text-[#09111F]'
                    : 'border border-white/25 bg-white/10 text-white hover:bg-white/20'
                )}
              >
                {tItem.label}
              </button>
            ))}
          </div>
        </header>

        {savedBanner && (
          <div
            role="status"
            data-testid="battery-saved-banner"
            className="flex items-center gap-2 rounded-2xl border border-[#C6F36C]/60 bg-[#059669]/30 px-4 py-3 text-sm font-bold text-[#ECFDF5]"
          >
            <CheckCircle2 className="h-4 w-4 text-[#C6F36C]" aria-hidden="true" />
            <span>{savedBanner}</span>
          </div>
        )}

        {tab === 'plan' ? (
          <section className="space-y-5 rounded-3xl border border-[#C6F36C]/25 bg-[#0C1526]/82 p-6 shadow-2xl backdrop-blur-xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display-heading text-xl font-extrabold">
                  7-Day Home Training Plan (From Weakest Test Areas)
                </h2>
                <p className="mt-1 text-xs text-[#C4D6EB]">
                  Priority focus: <strong className="text-[#C6F36C]">{weeklyPlan.weakAreas.join(' · ')}</strong>
                </p>
              </div>
              <span className="rounded-xl border border-[#FCD34D]/45 bg-[#B45309]/30 px-3 py-1.5 text-[11px] font-semibold text-[#FEF3C7]">
                {weeklyPlan.disclaimer}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {weeklyPlan.days.map((d) => (
                <div
                  key={d.day}
                  className="rounded-2xl border border-white/15 bg-black/25 p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-lg bg-[#C6F36C] px-2.5 py-0.5 text-xs font-extrabold text-[#09111F]">
                      {d.day}
                    </span>
                    <span className="font-mono text-xs text-[#7DD3FC]">{d.durationMin} min</span>
                  </div>
                  <h3 className="mt-2 text-sm font-extrabold text-white">{d.focus}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#CBD9EC]">{d.drill}</p>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Test selector rail */}
            <aside className="space-y-2.5 lg:col-span-4">
              {visibleTests.map((spec) => {
                const active = spec.id === selectedTestId;
                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => {
                      setSelectedTestId(spec.id);
                      setSwRunning(false);
                      setSwMs(0);
                      setCounterVal(0);
                      resetPlateTap();
                      exerciseStartRef.current = Date.now();
                    }}
                    className={cn(
                      'flex w-full items-start justify-between gap-2 rounded-2xl border p-4 text-left transition-all cursor-pointer',
                      active
                        ? 'border-[#C6F36C] bg-[#162922] text-white shadow-[0_0_24px_rgba(198,243,108,0.22)]'
                        : 'border-white/15 bg-[#0C1526]/90 text-white/90 hover:border-[#38BDF8]/55 hover:bg-[#111E36]'
                    )}
                  >
                    <div>
                      <p className="text-sm font-extrabold">{spec.title}</p>
                      <p className="mt-0.5 text-xs opacity-75">{spec.component}</p>
                    </div>
                    {spec.isPara ? (
                      <Accessibility className="h-4 w-4 shrink-0 text-[#7DD3FC]" aria-hidden="true" />
                    ) : (
                      <Activity className="h-4 w-4 shrink-0 text-[#C6F36C]" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </aside>

            {/* Interactive measurement runner */}
            <section className="space-y-5 rounded-3xl border border-[#38BDF8]/25 bg-[#0C1526]/82 p-6 shadow-2xl backdrop-blur-xl lg:col-span-8">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <input
                  value={athleteName}
                  onChange={(e) => setAthleteName(e.target.value)}
                  placeholder="Athlete name"
                  aria-label="Athlete name"
                  className="rounded-xl border border-white/20 bg-black/30 px-3 py-2 text-xs text-white"
                />
                <input
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="District"
                  aria-label="District"
                  className="rounded-xl border border-white/20 bg-black/30 px-3 py-2 text-xs text-white"
                />
                <input
                  type="number"
                  min={6}
                  max={25}
                  value={ageYears}
                  onChange={(e) => setAgeYears(Number(e.target.value) || 14)}
                  aria-label="Age in years"
                  className="rounded-xl border border-white/20 bg-black/30 px-3 py-2 text-xs text-white"
                />
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as AthleteGender)}
                  aria-label="Gender for reference norms"
                  className="rounded-xl border border-white/20 bg-[#102036] px-3 py-2 text-xs text-white"
                >
                  <option value="male">Male norm</option>
                  <option value="female">Female norm</option>
                  <option value="other">Combined norm</option>
                </select>
              </div>

              <div className="border-t border-white/15 pt-4">
                <h2 className="font-display-heading text-xl font-extrabold text-white">
                  {testSpec.title}
                </h2>
                <p className="mt-1 text-sm text-[#D0E0F5]">{testSpec.description}</p>
                <p className="mt-1 text-xs text-[#FDE68A]">{testSpec.protocolNote}</p>
              </div>

              {/* Measurement Modes */}
              {testSpec.measurementMode === 'bmi' && (
                <div className="grid gap-3 rounded-2xl border border-white/15 bg-black/25 p-4 sm:grid-cols-3 sm:items-end">
                  <label className="text-xs">
                    Height (cm)
                    <input
                      type="number"
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/20 bg-white/10 px-3 py-2 font-mono text-white"
                    />
                  </label>
                  <label className="text-xs">
                    Weight (kg)
                    <input
                      type="number"
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/20 bg-white/10 px-3 py-2 font-mono text-white"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => bmiValue && saveResult('bmi', bmiValue, 'kg/m²')}
                    className="rounded-xl bg-[#C6F36C] px-4 py-2.5 text-sm font-extrabold text-[#09111F] cursor-pointer"
                  >
                    Save BMI {bmiValue ?? '—'}
                  </button>
                </div>
              )}

              {testSpec.measurementMode === 'tap' && (
                <div className="space-y-4 rounded-2xl border border-white/15 bg-black/25 p-5">
                  <div className="flex items-center justify-between font-mono text-sm">
                    <span className="text-[#C6F36C] font-extrabold">
                      Taps: {tapCount} / 50 ({Math.floor(tapCount / 2)} / 25 cycles)
                    </span>
                    <span className="text-[#F5C451] font-extrabold">
                      {formatClock(tapElapsedMs)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <button
                      type="button"
                      data-testid="plate-tap-a"
                      onClick={() => handlePlateTap('A')}
                      className={cn(
                        'h-28 rounded-2xl border-2 text-2xl font-extrabold transition-transform active:scale-95 cursor-pointer',
                        lastPlate === 'B' || lastPlate === null
                          ? 'border-[#C6F36C] bg-[#C6F36C]/25 text-white'
                          : 'border-white/20 bg-white/10 text-white/60'
                      )}
                    >
                      TAP A
                    </button>
                    <button
                      type="button"
                      data-testid="plate-tap-b"
                      onClick={() => handlePlateTap('B')}
                      className={cn(
                        'h-28 rounded-2xl border-2 text-2xl font-extrabold transition-transform active:scale-95 cursor-pointer',
                        lastPlate === 'A'
                          ? 'border-[#38BDF8] bg-[#38BDF8]/30 text-white'
                          : 'border-white/20 bg-white/10 text-white/60'
                      )}
                    >
                      TAP B
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={resetPlateTap}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset Taps</span>
                  </button>
                </div>
              )}

              {testSpec.measurementMode === 'stopwatch' && (
                <div className="space-y-4 rounded-2xl border border-white/15 bg-black/25 p-5 text-center">
                  <p className="font-mono text-5xl font-extrabold text-[#C6F36C]">
                    {formatClock(swMs)}
                  </p>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSwRunning((r) => !r)}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#C6F36C] px-5 py-2.5 text-sm font-extrabold text-[#09111F] cursor-pointer"
                    >
                      {swRunning ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      <span>{swRunning ? 'Stop' : 'Start Timer'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSwRunning(false);
                        setSwMs(0);
                      }}
                      className="rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-bold cursor-pointer"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      disabled={swMs <= 0}
                      onClick={() => saveResult(testSpec.id, swMs / 1000, testSpec.unit)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#38BDF8] px-5 py-2.5 text-sm font-extrabold text-[#082032] disabled:opacity-45 cursor-pointer"
                    >
                      <Timer className="h-4 w-4" aria-hidden="true" />
                      <span>Save Time</span>
                    </button>
                  </div>
                </div>
              )}

              {testSpec.measurementMode === 'counter' && (
                <div className="space-y-4 rounded-2xl border border-white/15 bg-black/25 p-5 text-center">
                  <p className="font-mono text-5xl font-extrabold text-[#F5C451]">{counterVal}</p>
                  <p className="text-xs uppercase tracking-wider text-[#B9C8E4]">{testSpec.unit}</p>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setCounterVal((v) => v + 1)}
                      className="rounded-xl bg-[#C6F36C] px-6 py-3 text-base font-extrabold text-[#09111F] cursor-pointer"
                    >
                      +1 {testSpec.unit}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCounterVal((v) => Math.max(0, v - 1))}
                      className="rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-sm font-bold cursor-pointer"
                    >
                      -1
                    </button>
                    <button
                      type="button"
                      onClick={() => saveResult(testSpec.id, counterVal, testSpec.unit)}
                      className="rounded-xl bg-[#38BDF8] px-5 py-3 text-sm font-extrabold text-[#082032] cursor-pointer"
                    >
                      Save Score
                    </button>
                  </div>
                </div>
              )}

              {testSpec.measurementMode === 'manual_or_camera' && (
                <div className="space-y-3 rounded-2xl border border-white/15 bg-black/25 p-5">
                  <div className="flex flex-wrap items-end gap-3">
                    <label className="flex-1 min-w-[140px] text-xs">
                      Measured value ({testSpec.unit})
                      <input
                        type="number"
                        step="0.1"
                        value={manualVal}
                        onChange={(e) => setManualVal(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-white/20 bg-white/10 px-3 py-2 font-mono text-white"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold text-[#A7F3D0]">
                      <input
                        type="checkbox"
                        checked={verifiedRef}
                        onChange={(e) => setVerifiedRef(e.target.checked)}
                      />
                      <span>Verified reference marker</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => saveResult(testSpec.id, Number(manualVal) || 0, testSpec.unit)}
                      className="rounded-xl bg-[#C6F36C] px-5 py-2.5 text-sm font-extrabold text-[#09111F] cursor-pointer"
                    >
                      Save Result
                    </button>
                  </div>
                  <input
                    value={conditionsNote}
                    onChange={(e) => setConditionsNote(e.target.value)}
                    placeholder="Testing conditions (e.g. indoor mat, clay track, sunny)"
                    className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white/90"
                  />
                </div>
              )}

              {/* Norms & Percentiles Provenance Notice */}
              <div className="rounded-2xl border border-[#F5C451]/35 bg-[#F5C451]/10 p-3.5 text-xs text-[#FEF3C7]">
                <Award className="mr-1.5 inline h-4 w-4 text-[#F5C451]" aria-hidden="true" />
                {computeTestPercentile(testSpec.id, Number(manualVal) || 20, ageYears, gender).sourceNote}
              </div>

              {/* Recent Battery Results */}
              <div className="space-y-2 border-t border-white/15 pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#B9C8E4]">
                  Recent Battery Records ({results.length})
                </h3>
                <ul className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {results.slice(0, 6).map((r) => (
                    <li
                      key={r.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-3.5 py-2 text-xs"
                    >
                      <div>
                        <strong className="text-white">{r.athleteName}</strong> ·{' '}
                        <span className="text-[#B9C8E4]">
                          {KHELO_INDIA_TESTS.find((t) => t.id === r.testId)?.title ?? r.testId}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 font-mono">
                        <span className="font-bold text-[#C6F36C]">
                          {r.value} {r.unit}
                        </span>
                        <span className="rounded-full bg-[#38BDF8]/20 px-2 py-0.5 text-[10px] font-bold text-[#7DD3FC]">
                          {r.percentile}th · {r.band}
                        </span>
                        {r.verifiedReference && (
                          <span className="rounded-full bg-[#059669]/30 px-2 py-0.5 text-[10px] font-bold text-[#6EE7B7]">
                            Verified
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Bursting crackers & rocket celebration whenever an exercise finishes */}
      <CelebrationCard
        open={celebration.open}
        exerciseName={celebration.exerciseName}
        goalReps={celebration.goalReps}
        validReps={celebration.validReps}
        durationMs={celebration.durationMs}
        ruleMode="strict"
        reducedMotion={effectiveReducedMotion}
        mode="goal"
        onContinue={() => setCelebration((c) => ({ ...c, open: false }))}
        onFinishAndViewProgress={() => {
          setCelebration((c) => ({ ...c, open: false }));
          navigate('/progress');
        }}
        onClose={() => setCelebration((c) => ({ ...c, open: false }))}
      />
    </div>
  );
}
