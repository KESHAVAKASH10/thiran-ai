import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Award, RotateCcw, Sparkles, Timer, Trophy, X } from 'lucide-react';
import { playCelebrationSound } from '@/adapters/celebrationSound';
import { Button } from '@/components/ui/Button';

interface CelebrationCardProps {
  open: boolean;
  exerciseName: string;
  goalReps: number;
  validReps: number;
  durationMs: number;
  ruleMode: 'practice' | 'strict';
  reducedMotion?: boolean;
  mode?: 'goal' | 'session';
  onContinue: () => void;
  onFinishAndViewProgress: () => void;
  onClose: () => void;
}

export function formatGoalDuration(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const tenths = Math.floor((totalSec * 10) % 10);
  return mins > 0
    ? `${mins}m ${String(secs).padStart(2, '0')}.${tenths}s`
    : `${secs}.${tenths}s`;
}

const BURST_COLORS = ['#C6F36C', '#F5C451', '#FF6B4A', '#38BDF8', '#E879F9', '#A8E6BC', '#FDE047'];

const ROCKETS = [
  { id: 'r1', left: '14%', color: '#FF6B4A', rx: '12px', delay: '0s' },
  { id: 'r2', left: '32%', color: '#C6F36C', rx: '-16px', delay: '0.45s' },
  { id: 'r3', left: '68%', color: '#38BDF8', rx: '14px', delay: '0.25s' },
  { id: 'r4', left: '86%', color: '#FDE047', rx: '-12px', delay: '0.7s' },
];

export function CelebrationCard({
  open,
  exerciseName,
  goalReps,
  validReps,
  durationMs,
  ruleMode,
  reducedMotion = false,
  mode = 'goal',
  onContinue,
  onFinishAndViewProgress,
  onClose,
}: CelebrationCardProps) {
  const { t } = useTranslation();

  // Play gentle celebration fanfare + soft cracker pops whenever opened (suppressed when reducedMotion is true)
  useEffect(() => {
    if (!open || reducedMotion) return;
    playCelebrationSound(true);
  }, [open, reducedMotion]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const particles = useMemo(
    () =>
      Array.from({ length: 34 }, (_, i) => {
        const angle = (i / 34) * Math.PI * 2;
        const radius = 92 + (i % 4) * 40;
        const tx = Math.cos(angle) * radius;
        const ty = Math.sin(angle) * radius - 34;
        return {
          id: i,
          color: BURST_COLORS[i % BURST_COLORS.length],
          tx,
          ty,
          delay: (i % 8) * 0.055,
          size: 7 + (i % 3) * 3,
          shape: i % 3 === 0 ? 'rounded-full' : 'rounded-sm',
        };
      }),
    []
  );

  if (!open) return null;

  const isSessionGreeting = mode === 'session' || goalReps <= 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="celebration-title"
      data-testid="goal-celebration-card"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
    >
      {/* Launching fireworks rockets across full overlay */}
      {!reducedMotion && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {ROCKETS.map((rocket) => (
            <div
              key={rocket.id}
              className="absolute bottom-8"
              style={{
                left: rocket.left,
                ['--rx' as string]: rocket.rx,
                animation: `thiran-rocket-launch 2.2s ease-out ${rocket.delay} infinite`,
              }}
            >
              {/* Rocket head + glowing tail */}
              <span
                className="block h-3.5 w-2 rounded-full shadow-lg"
                style={{
                  backgroundColor: rocket.color,
                  boxShadow: `0 0 14px ${rocket.color}, 0 16px 20px ${rocket.color}99`,
                }}
              />
              <span
                className="mx-auto block h-14 w-0.5 opacity-80"
                style={{
                  background: `linear-gradient(to bottom, ${rocket.color}, transparent)`,
                }}
              />
            </div>
          ))}
          {/* Glowing starburst flashes */}
          {ROCKETS.map((rocket, idx) => (
            <span
              key={`${rocket.id}-flash`}
              className="absolute h-28 w-28 rounded-full"
              style={{
                left: rocket.left,
                top: `${22 + (idx % 2) * 14}%`,
                background: `radial-gradient(circle, ${rocket.color}CC 0%, ${rocket.color}33 45%, transparent 72%)`,
                animation: `thiran-rocket-flash 2.2s ease-out ${rocket.delay} infinite`,
              }}
            />
          ))}
        </div>
      )}

      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border-2 border-[#F5C451]/70 bg-gradient-to-br from-[#132238]/96 via-[#1B2F4F]/95 to-[#0D192B]/98 p-6 text-white shadow-[0_30px_80px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:p-8">
        {/* Popping cracker / confetti particles */}
        {!reducedMotion && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {particles.map((p) => (
              <span
                key={p.id}
                className={`absolute left-1/2 top-1/3 ${p.shape}`}
                style={{
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  backgroundColor: p.color,
                  transform: 'translate(-50%, -50%)',
                  animation: `thiran-cracker-burst 1.55s ease-out ${p.delay}s infinite`,
                  ['--tx' as string]: `${p.tx}px`,
                  ['--ty' as string]: `${p.ty}px`,
                }}
              />
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label={t('celebration.close')}
          className="absolute right-4 top-4 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="relative z-10 flex flex-col items-center space-y-5 text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-3xl border-2 border-[#F5C451] bg-[#F5C451]/20 text-[#F5C451] shadow-[0_0_32px_rgba(245,196,81,0.35)]">
            <Trophy className="h-10 w-10" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-[#C6F36C]/45 bg-[#C6F36C]/20 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#C6F36C]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {ruleMode === 'strict'
                  ? t('celebration.strictBadge')
                  : isSessionGreeting
                    ? t('celebration.validRepGreeting')
                    : t('celebration.goalBadge')}
              </span>
            </p>
            <h2
              id="celebration-title"
              className="font-display-heading text-3xl font-extrabold tracking-tight text-white sm:text-4xl"
            >
              {isSessionGreeting ? t('celebration.sessionCompleteTitle') : t('celebration.title')}
            </h2>
            <p className="text-sm text-[#D6E2F2] sm:text-base">
              {isSessionGreeting
                ? t('celebration.sessionCompleteSubtitle', {
                    exercise: exerciseName,
                    reps: validReps,
                    time: formatGoalDuration(durationMs),
                  })
                : t('celebration.subtitle', { exercise: exerciseName, goal: goalReps })}
            </p>
          </div>

          <div className="grid w-full grid-cols-2 gap-3 rounded-2xl border border-white/20 bg-black/35 p-4">
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#B6CBE0]">
                <Award className="h-3.5 w-3.5 text-[#C6F36C]" aria-hidden="true" />
                <span>{t('celebration.repsLabel')}</span>
              </span>
              <p className="font-mono text-2xl font-extrabold text-[#C6F36C] sm:text-3xl">
                {goalReps > 0 ? `${validReps} / ${goalReps}` : validReps}
              </p>
            </div>
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#B6CBE0]">
                <Timer className="h-3.5 w-3.5 text-[#F5C451]" aria-hidden="true" />
                <span>{t('celebration.timeLabel')}</span>
              </span>
              <p
                className="font-mono text-2xl font-extrabold text-[#F5C451] sm:text-3xl"
                data-testid="celebration-time"
              >
                {formatGoalDuration(durationMs)}
              </p>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center justify-center gap-2.5 pt-1">
            <Button variant="primary" onClick={onFinishAndViewProgress} className="flex-1 min-w-[140px]">
              <span>{t('celebration.saveAndProgress')}</span>
            </Button>
            <Button variant="secondary" onClick={onContinue} className="flex-1 min-w-[140px]">
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{t('celebration.keepGoing')}</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
