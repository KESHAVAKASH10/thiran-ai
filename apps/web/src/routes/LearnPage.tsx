import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { PracticeLevel } from '@thiran/contracts';
import { contentCatalogAdapter } from '@/adapters/contentCatalogAdapter';
import { getSportPracticePlan } from '@/data/sportPracticePlans';
import { KHELO_INDIA_TESTS } from '@/lib/kheloIndiaBattery';
import { SportsAcademyPanel } from '@/features/member5/SportsAcademyPanel';
import { createSampleVisualizationFixture } from '@/adapters/sampleVisualizationFixture';
import { MovementExplorer2D } from '@/components/visualization/MovementExplorer2D';
import { MotionTimeline } from '@/components/visualization/MotionTimeline';
import { useMovementPlayback } from '@/components/visualization/useMovementPlayback';
import { Button } from '@/components/ui/Button';
import { useAppContext } from '@/context/AppContext';
import { cn } from '@/lib/cn';
import { ROUTE_THEMES } from '@/themes/routeThemes';

const LEARN_THEME_VARS = {
  '--bg': ROUTE_THEMES.learn.bg,
  '--surface': ROUTE_THEMES.learn.surface,
  '--surface-elevated': ROUTE_THEMES.learn.surfaceElevated,
  '--text': ROUTE_THEMES.learn.text,
  '--text-muted': ROUTE_THEMES.learn.textMuted,
  '--border': ROUTE_THEMES.learn.border,
  '--accent': ROUTE_THEMES.learn.accent,
  '--on-accent': ROUTE_THEMES.learn.onAccent,
  '--focus-ring': ROUTE_THEMES.learn.focusRing,
  '--status-positive': ROUTE_THEMES.learn.statusPositive,
  '--status-warning': ROUTE_THEMES.learn.statusWarning,
  '--status-danger': ROUTE_THEMES.learn.statusDanger,
} as React.CSSProperties;

function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

const LESSON_CARD_TINTS = [
  { bg: '#2A1216', idleBg: '#1D0C10', border: '#6B2A2F', accent: '#FDE047', badgeBg: '#422006', badgeText: '#FEF08A' },
  { bg: '#2D1114', idleBg: '#1E0B0E', border: '#7F1D1D', accent: '#F87171', badgeBg: '#450A0A', badgeText: '#FECACA' },
  { bg: '#2B180F', idleBg: '#1E100A', border: '#78350F', accent: '#FBBF24', badgeBg: '#451A03', badgeText: '#FDE68A' },
  { bg: '#2E121A', idleBg: '#1F0C12', border: '#881337', accent: '#FB7185', badgeBg: '#4C0519', badgeText: '#FECDD3' },
  { bg: '#2A1511', idleBg: '#1C0E0C', border: '#9A3412', accent: '#FDBA74', badgeBg: '#431407', badgeText: '#FFEDD5' },
];

const PLAN_CARD_THEMES = [
  {
    bg: 'linear-gradient(155deg, rgba(66,32,6,0.92) 0%, rgba(30,13,16,0.96) 100%)',
    border: 'rgba(253, 224, 71, 0.48)',
    accent: '#FDE047',
    pillBg: 'rgba(253, 224, 71, 0.16)',
    pillText: '#FEF08A',
    cta: 'linear-gradient(135deg, #FACC15 0%, #FDE047 100%)',
    ctaText: '#1A0A0D',
    text: '#FFFBEB',
  },
  {
    bg: 'linear-gradient(155deg, rgba(127,29,29,0.9) 0%, rgba(30,11,14,0.96) 100%)',
    border: 'rgba(248, 113, 113, 0.5)',
    accent: '#FCA5A5',
    pillBg: 'rgba(248, 113, 113, 0.18)',
    pillText: '#FECACA',
    cta: 'linear-gradient(135deg, #DC2626 0%, #EF4444 100%)',
    ctaText: '#FFFFFF',
    text: '#FFF1F2',
  },
  {
    bg: 'linear-gradient(155deg, rgba(120,53,15,0.9) 0%, rgba(30,13,13,0.96) 100%)',
    border: 'rgba(251, 191, 36, 0.48)',
    accent: '#FCD34D',
    pillBg: 'rgba(251, 191, 36, 0.16)',
    pillText: '#FDE68A',
    cta: 'linear-gradient(135deg, #D97706 0%, #FACC15 100%)',
    ctaText: '#1A0A0D',
    text: '#FFFBEB',
  },
  {
    bg: 'linear-gradient(155deg, rgba(136,19,55,0.9) 0%, rgba(28,10,15,0.96) 100%)',
    border: 'rgba(253, 164, 175, 0.45)',
    accent: '#FDA4AF',
    pillBg: 'rgba(253, 164, 175, 0.16)',
    pillText: '#FFE4E6',
    cta: 'linear-gradient(135deg, #B91C1C 0%, #F59E0B 100%)',
    ctaText: '#FFFFFF',
    text: '#FFF1F2',
  },
];

export function LearnPage() {
  const { t } = useTranslation();
  const { preferences, currentProfile } = useAppContext();
  const [searchParams, setSearchParams] = useSearchParams();

  const lessons = useMemo(() => contentCatalogAdapter.getLessons(), []);
  const sports = useMemo(() => contentCatalogAdapter.getSports(), []);
  const sportById = useMemo(() => new Map(sports.map((sport) => [sport.id, sport])), [sports]);

  const lessonParam = searchParams.get('lesson');

  const activeLesson = useMemo(() => {
    if (lessonParam) {
      const matched = contentCatalogAdapter.getLessonById(lessonParam);
      if (matched) return matched;
    }
    return contentCatalogAdapter.getLessonById('sprint_drive') ?? lessons[0];
  }, [lessonParam, lessons]);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [practiceLevel, setPracticeLevel] = useState<PracticeLevel>('beginner');
  const [selectedPlanSportId, setSelectedPlanSportId] = useState<string>(
    currentProfile.preferredSports[0] ?? activeLesson?.sportId ?? 'sprint'
  );

  const practicePlan = useMemo(
    () => getSportPracticePlan(selectedPlanSportId),
    [selectedPlanSportId]
  );
  const levelExercises = practicePlan.levels[practiceLevel];

  const lessonVizPayload = useMemo(
    () =>
      createSampleVisualizationFixture(
        activeLesson?.sportId ?? 'sprint',
        activeLesson?.protocolId ?? 'proto_sprint_drive',
        { includeMissingGap: false, includeWorldLandmarks: false }
      ),
    [activeLesson]
  );

  const playback = useMovementPlayback(lessonVizPayload, { initialPlaying: false });
  const currentFrame = playback.currentFrame;

  const speechSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined';

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech synthesis cancellation errors in restricted browsers
      }
    }
    setIsSpeaking(false);
  }, []);

  // Reset speech whenever the selected lesson changes
  useEffect(() => {
    stopSpeech();
  }, [activeLesson?.id, stopSpeech]);

  // Cancel speech cleanly when switching language
  useEffect(() => {
    stopSpeech();
  }, [preferences.language, stopSpeech]);

  // Cancel speech cleanly on unmount
  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, [stopSpeech]);

  const handleSelectLesson = (lessonId: string) => {
    stopSpeech();
    playback.pause();
    playback.seek(0);
    const next = new URLSearchParams(searchParams);
    next.set('lesson', lessonId);
    setSearchParams(next);
  };

  const handleJumpToCue = (timestampMs: number) => {
    playback.pause();
    playback.seek(timestampMs);
  };

  const handleToggleSpeech = () => {
    if (!activeLesson || !speechSupported) return;
    if (isSpeaking) {
      stopSpeech();
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const transcriptText = t(activeLesson.transcriptKey);
      const utterance = new window.SpeechSynthesisUtterance(transcriptText);
      utterance.lang = preferences.language === 'ta' ? 'ta-IN' : 'en-US';
      utterance.rate = 0.96;
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsSpeaking(false);
    }
  };

  const activeSport = activeLesson ? sportById.get(activeLesson.sportId) : undefined;
  const relatedLessons = useMemo(() => {
    if (!activeLesson) return [];
    return activeLesson.relatedSkillIds
      .map((id) => contentCatalogAdapter.getLessonById(id))
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
  }, [activeLesson]);

  // Identify closest cue to current frame for active cue chip styling & live caption
  const activeCue = useMemo(() => {
    if (!activeLesson || !currentFrame || activeLesson.cues.length === 0) return null;
    let closest = activeLesson.cues[0];
    let minDiff = Math.abs(closest.timestampMs - currentFrame.timestampMs);
    for (const cue of activeLesson.cues) {
      const diff = Math.abs(cue.timestampMs - currentFrame.timestampMs);
      if (diff < minDiff) {
        minDiff = diff;
        closest = cue;
      }
    }
    return closest;
  }, [activeLesson, currentFrame]);
  const activeCueId = activeCue?.id ?? null;

  if (!activeLesson) {
    return null;
  }

  return (
    <div
      data-theme="learn"
      style={LEARN_THEME_VARS}
      className="thiran-learn-studio-bg relative min-h-full text-[#FFF8E7]"
    >
      {/* Subtly dimmed court photography blended into dark crimson + warm light-yellow veil */}
      <div className="pointer-events-none fixed inset-0 -z-0 overflow-hidden" aria-hidden="true">
        <img
          src="/images/learn-studio-bg.jpg"
          alt=""
          className="h-full w-full object-cover object-center opacity-22 brightness-75 contrast-115 saturate-110"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(135deg, rgba(22,8,11,0.88) 0%, rgba(76,17,24,0.72) 45%, rgba(56,42,10,0.7) 82%, rgba(20,8,10,0.92) 100%)',
          }}
        />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl space-y-8 px-4 py-7 sm:px-6 sm:py-10">
        {/* Dark Hero Banner — deep crimson red blended with warm light-yellow glow */}
        <header className="relative overflow-hidden rounded-3xl border border-[#FDE047]/30 bg-gradient-to-br from-[#450A0A] via-[#7F1D1D] to-[#422006] p-6 text-white shadow-[0_24px_60px_rgba(0,0,0,0.55)] sm:p-9">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-14 -top-14 h-64 w-64 rounded-full bg-[#FDE047]/28 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-1/4 h-48 w-48 rounded-full bg-[#DC2626]/35 blur-3xl"
          />

          <svg
            aria-hidden="true"
            viewBox="0 0 800 260"
            className="pointer-events-none absolute right-0 top-0 h-full w-3/4 opacity-25"
            preserveAspectRatio="xMaxYMid slice"
          >
            <circle cx="660" cy="130" r="102" fill="none" stroke="#FEF08A" strokeWidth="2.2" />
            <circle cx="660" cy="130" r="158" fill="none" stroke="#FCA5A5" strokeWidth="1.6" strokeDasharray="8 7" />
            <path d="M360 260 Q 520 75 790 20" fill="none" stroke="#FDE047" strokeWidth="2.4" />
          </svg>

          <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl space-y-3">
              <p className="inline-flex items-center gap-2 rounded-full border border-[#FDE047]/50 bg-[#FDE047]/15 px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-[#FEF08A] backdrop-blur-md">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('learn.eyebrow')}</span>
              </p>
              <h1 className="font-display-heading text-2xl font-extrabold leading-tight tracking-tight text-[#FFFBEB] sm:text-4xl">
                {t('learn.title')}
              </h1>
              <p className="text-sm leading-relaxed text-[#FDE8D2] sm:text-base">
                {t('learn.subtitle')}
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 shrink-0">
              <div className="rounded-2xl border border-[#FDE047]/45 bg-black/35 px-4 py-2.5 backdrop-blur-md">
                <span className="block font-mono text-xl font-extrabold text-[#FDE047]">
                  {lessons.length}
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#FEF9C3]">
                  {t('learn.coachReviewed')}
                </span>
              </div>
              <div className="rounded-2xl border border-[#FCA5A5]/45 bg-black/35 px-4 py-2.5 backdrop-blur-md">
                <span className="block font-mono text-xl font-extrabold text-[#FCA5A5]">
                  {sports.length}
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#FEE2E2]">
                  {t('nav.discover')}
                </span>
              </div>
              <div className="rounded-2xl border border-[#FDBA74]/45 bg-black/35 px-4 py-2.5 backdrop-blur-md">
                <span className="block font-mono text-xl font-extrabold text-[#FDBA74]">
                  7
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#FFEDD5]">
                  Languages
                </span>
              </div>
            </div>
          </div>

          <p className="relative z-10 mt-5 inline-flex items-start gap-2 rounded-2xl border border-white/15 bg-black/35 px-3.5 py-2 text-xs font-medium text-[#FEF3C7] backdrop-blur-md">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FDE047]" aria-hidden="true" />
            <span>{t('learn.contentNotice')}</span>
          </p>
        </header>

        {/* Personalized Sport Practice Plan — Dark Glass Yellow/Red Card */}
        <section
          aria-labelledby="sport-plan-heading"
          data-testid="sport-practice-plan"
          className="relative overflow-hidden rounded-3xl border border-[#FDE047]/30 bg-[#1F0E12]/88 p-5 shadow-[0_20px_50px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-7"
        >
          <div aria-hidden="true" className="thiran-learn-rainbow-bar absolute inset-x-0 top-0 h-1.5" />

          <div className="flex flex-col justify-between gap-4 pt-1 md:flex-row md:items-center">
            <div className="space-y-1">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-[#FDE047]/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#FDE047]">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>{t('learn.plan.eyebrow')}</span>
              </p>
              <h2 id="sport-plan-heading" className="font-display-heading text-xl font-extrabold text-[#FFFBEB] sm:text-2xl">
                {t('learn.plan.title')}
              </h2>
              <p className="text-xs text-[#F5DFC2] sm:text-sm">
                {t('learn.plan.subtitle')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:shrink-0">
              <select
                aria-label={t('learn.plan.selectSport')}
                value={selectedPlanSportId}
                onChange={(e) => setSelectedPlanSportId(e.target.value)}
                data-testid="plan-sport-select"
                className="min-h-10 max-w-full rounded-xl border border-[#FDE047]/35 bg-[#160A0D] px-3.5 py-1.5 text-sm font-bold text-[#FFFBEB]"
              >
                {sports.map((s) => (
                  <option key={s.id} value={s.id}>
                    {t(s.titleKey)}
                  </option>
                ))}
              </select>

              <div className="inline-flex shrink-0 rounded-xl border border-[#FDE047]/30 bg-black/35 p-1">
                {(['beginner', 'advanced'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setPracticeLevel(lvl)}
                    aria-pressed={practiceLevel === lvl}
                    data-testid={`plan-level-${lvl}`}
                    className={cn(
                      'rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition-all cursor-pointer',
                      practiceLevel === lvl
                        ? lvl === 'beginner'
                          ? 'bg-[#FDE047] text-[#1A0A0D]'
                          : 'bg-[#DC2626] text-white'
                        : 'text-[#F5DFC2] hover:text-white'
                    )}
                  >
                    {t(`learn.plan.levels.${lvl}`)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Practice Plan cards use distinct jewel-toned multi-color themes */}
          <div
            className={cn(
              'mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2',
              levelExercises.length > 2 ? 'lg:grid-cols-4' : 'lg:grid-cols-2'
            )}
          >
            {levelExercises.map((ex, idx) => {
              const exSport = sportById.get(ex.sportId);
              const palette = PLAN_CARD_THEMES[idx % PLAN_CARD_THEMES.length];
              return (
                <div
                  key={ex.id}
                  style={{
                    background: palette.bg,
                    borderColor: palette.border,
                    color: palette.text,
                  }}
                  className="flex flex-col justify-between rounded-2xl border p-4 shadow-sm transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        style={{ backgroundColor: palette.pillBg, color: palette.pillText }}
                        className="rounded-lg px-2.5 py-0.5 text-[11px] font-extrabold"
                      >
                        #{idx + 1} · {t(`learn.plan.levels.${practiceLevel}`)}
                      </span>
                      <span
                        style={{ color: palette.accent }}
                        className="font-mono text-sm font-extrabold"
                      >
                        {ex.goalReps} reps
                      </span>
                    </div>
                    <h3 className="font-display-heading text-base font-extrabold">
                      {exSport ? t(exSport.titleKey) : ex.sportId}
                    </h3>
                    <p className="text-xs leading-relaxed opacity-85">
                      {preferences.language === 'ta' ? ex.tipTa : ex.tipEn}
                    </p>
                  </div>

                  <Link
                    to={`/assess?sport=${ex.sportId}&protocol=${ex.protocolId}&goal=${ex.goalReps}&level=${practiceLevel}&ruleMode=${ex.recommendedMode}`}
                    style={{ background: palette.cta, color: palette.ctaText }}
                    className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold shadow-sm transition-opacity hover:opacity-94"
                  >
                    <span>{t('learn.plan.startExercise', { count: ex.goalReps })}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              );
            })}
          </div>
        </section>

        {/* Essential Fitness Battery Exercises & Guides (linked straight into /assess) */}
        <section
          aria-labelledby="learn-battery-heading"
          data-testid="learn-fitness-battery-section"
          className="relative overflow-hidden rounded-3xl border border-[#FDE047]/30 bg-[#1F0E12]/90 p-5 shadow-[0_20px_50px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-7"
        >
          <div aria-hidden="true" className="thiran-learn-rainbow-bar absolute inset-x-0 top-0 h-1.5" />
          <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
            <div>
              <p className="inline-flex items-center gap-1.5 rounded-full bg-[#FDE047]/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#FDE047]">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>Essential Fitness Battery</span>
              </p>
              <h2 id="learn-battery-heading" className="font-display-heading mt-1 text-xl font-extrabold text-[#FFFBEB] sm:text-2xl">
                Learn &amp; Practice Core Fitness &amp; Adaptive Tests
              </h2>
              <p className="mt-0.5 text-xs text-[#F5DFC2] sm:text-sm">
                Understand each official test protocol — BMI, Plate Tapping, Sit &amp; Reach, Curl-Up, 50m Dash, 600m Run/Walk, Flamingo Balance &amp; Para seated tests — then launch straight into Assess.
              </p>
            </div>
            <Link
              to="/battery"
              className="rounded-xl border border-[#FDE047]/45 bg-[#FDE047]/15 px-3.5 py-2 text-xs font-extrabold text-[#FEF08A] hover:bg-[#FDE047]/25"
            >
              Open Full Battery Hub →
            </Link>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {KHELO_INDIA_TESTS.map((item, idx) => {
              const cardTheme = PLAN_CARD_THEMES[idx % PLAN_CARD_THEMES.length];
              return (
                <div
                  key={item.id}
                  style={{
                    background: cardTheme.bg,
                    borderColor: cardTheme.border,
                    color: cardTheme.text,
                  }}
                  className="flex flex-col justify-between rounded-2xl border p-4 shadow-sm"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        style={{ backgroundColor: cardTheme.pillBg, color: cardTheme.pillText }}
                        className="rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
                      >
                        {item.isPara ? 'Adaptive / Para' : item.component}
                      </span>
                      <span className="font-mono text-[11px] font-bold" style={{ color: cardTheme.accent }}>
                        {item.unit}
                      </span>
                    </div>
                    <h3 className="font-display-heading text-base font-extrabold">{item.title}</h3>
                    <p className="text-xs leading-relaxed opacity-85">{item.description}</p>
                    <p className="text-[11px] italic opacity-75">{item.protocolNote}</p>
                  </div>

                  <Link
                    to={`/assess?battery=${item.id}`}
                    style={{ background: cardTheme.cta, color: cardTheme.ctaText }}
                    className="mt-3.5 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold"
                  >
                    <span>Practice in Assess</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              );
            })}
          </div>
        </section>

        {/* Main reading + lesson layout */}
        <div className="grid gap-7 lg:grid-cols-[330px_minmax(0,1fr)] lg:items-start">
          {/* Browsable Lesson List */}
          <aside aria-label={t('learn.eyebrow')} className="space-y-3 lg:sticky lg:top-20">
            <ul className="space-y-2.5">
              {lessons.map((lesson, idx) => {
                const isActive = lesson.id === activeLesson.id;
                const sport = sportById.get(lesson.sportId);
                const sportLabel = sport ? t(sport.titleKey) : lesson.sportId;
                const tint = LESSON_CARD_TINTS[idx % LESSON_CARD_TINTS.length];
                return (
                  <li key={lesson.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectLesson(lesson.id)}
                      aria-current={isActive ? 'true' : undefined}
                      aria-pressed={isActive}
                      data-testid={`lesson-card-${lesson.id}`}
                      style={{
                        backgroundColor: isActive ? tint.bg : tint.idleBg,
                        borderColor: isActive ? tint.accent : tint.border,
                        borderLeftColor: tint.accent,
                      }}
                      className={cn(
                        'w-full rounded-2xl border border-l-4 p-4 text-left backdrop-blur-md transition-all duration-200 cursor-pointer',
                        isActive
                          ? 'shadow-[0_10px_28px_rgba(36,27,78,0.14)] ring-1 ring-black/5 -translate-y-0.5'
                          : 'hover:bg-white hover:shadow-sm'
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          style={{ backgroundColor: tint.badgeBg, color: tint.badgeText }}
                          className="inline-flex items-center rounded-lg px-2.5 py-0.5 text-xs font-extrabold"
                        >
                          {sportLabel}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#F5DFC2]">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{lesson.durationLabel}</span>
                        </span>
                      </div>

                      <h2 className="mt-2.5 text-sm font-extrabold leading-snug text-[#FFFBEB] sm:text-[15px]">
                        {t(lesson.titleKey)}
                      </h2>

                      {lesson.coachReviewed && (
                        <div className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#86EFAC]">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t('learn.coachReviewed')}</span>
                        </div>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          {/* Active Lesson Showcase — Dark Obsidian-Crimson Glass Reading Card */}
          <article
            aria-labelledby="active-lesson-title"
            className="relative space-y-6 overflow-hidden rounded-3xl border border-[#FDE047]/30 bg-[#1F0E12]/92 p-5 text-[#FFF8E7] shadow-[0_22px_56px_rgba(0,0,0,0.52)] backdrop-blur-xl sm:p-8"
          >
            <div aria-hidden="true" className="thiran-learn-rainbow-bar absolute inset-x-0 top-0 h-1.5" />

            <div className="space-y-3 border-b border-[#5E2B2E] pb-5 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-lg bg-[#DC2626] px-2.5 py-1 text-xs font-extrabold text-white">
                  {t('viz.demonstrationLabel')}
                </span>
                <span className="inline-flex items-center rounded-lg border border-[#FDE047]/45 bg-[#FDE047]/15 px-3 py-1 text-xs font-extrabold text-[#FEF08A]">
                  {activeSport ? t(activeSport.titleKey) : activeLesson.sportId}
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg border border-[#FDBA74]/40 bg-[#7C2D12]/45 px-2.5 py-1 text-xs font-bold text-[#FFEDD5]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{activeLesson.durationLabel}</span>
                </span>
                {activeLesson.coachReviewed && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-[#86EFAC]/40 bg-[#052E16]/60 px-2.5 py-1 text-xs font-extrabold text-[#86EFAC]">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('learn.coachReviewed')}</span>
                  </span>
                )}
              </div>

              <h2
                id="active-lesson-title"
                className="font-display-heading text-xl font-extrabold tracking-tight text-[#FFFBEB] sm:text-3xl"
              >
                {t(activeLesson.titleKey)}
              </h2>

              <p className="max-w-prose text-base leading-relaxed text-[#F5DFC2]">
                {t(activeLesson.summaryKey)}
              </p>

              <p className="text-xs font-bold uppercase tracking-wider text-[#FDE047]">
                {t('assess.protocolLabel')}:{' '}
                <span className="text-[#FFFBEB]">
                  {t(contentCatalogAdapter.getProtocolNameKey(activeLesson.protocolId))}
                </span>
              </p>
            </div>

            {/* Shared Movement Player Demonstration (2D presentation when 3D depth absent) */}
            <section aria-label={t('learn.playDemo')} className="space-y-4">
              <MovementExplorer2D payload={lessonVizPayload} playback={playback} />
              {activeCue && (
                <div
                  data-testid="learn-live-caption"
                  aria-live="polite"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FDE047]/40 bg-[#422006]/70 px-4 py-2.5 text-xs text-[#FEF9C3] sm:text-sm"
                >
                  <span className="font-semibold">
                    {preferences.language === 'ta'
                      ? t(activeCue.cueKey, { defaultValue: activeCue.fallbackCue })
                      : `${t(activeCue.cueKey, { defaultValue: '' })} — ${activeCue.fallbackCue}`}
                  </span>
                  <span className="font-mono text-xs font-bold text-[#FDE047]">
                    {formatSeconds(activeCue.timestampMs)}
                  </span>
                </div>
              )}
              <MotionTimeline payload={lessonVizPayload} playback={playback} compact={true} />
            </section>

            {/* Audio Cue Readout (Tamil / English Speech Synthesis Fallback) */}
            <section
              aria-label={t('learn.playAudio')}
              className="flex flex-col gap-3 rounded-2xl border border-[#7F1D1D] bg-[#450A0A]/55 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#FDE047]/40 bg-black/35 text-[#FDE047]">
                  {isSpeaking ? (
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
                <p className="text-xs leading-relaxed text-[#FEE2E2]">
                  {t('learn.audioPendingNote')}
                </p>
              </div>

              <Button
                type="button"
                variant={isSpeaking ? 'primary' : 'secondary'}
                size="sm"
                onClick={handleToggleSpeech}
                disabled={!speechSupported}
                aria-pressed={isSpeaking}
                data-testid="lesson-audio-toggle"
                className="shrink-0"
              >
                {isSpeaking ? (
                  <>
                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                    <span>{t('learn.stopAudio')}</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                    <span>{t('learn.playAudio')}</span>
                  </>
                )}
              </Button>
            </section>

            {/* Full Transcript & Timestamped Cue Chips */}
            <section aria-labelledby="transcript-heading" className="space-y-4">
              <h3
                id="transcript-heading"
                className="font-display-heading text-lg font-bold text-[var(--text)]"
              >
                {t('learn.transcriptHeading')}
              </h3>

              {/* Timestamped Cue Chips */}
              {activeLesson.cues.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {activeLesson.cues.map((cue) => {
                    const isCueActive = activeCueId === cue.id;
                    return (
                      <button
                        key={cue.id}
                        type="button"
                        onClick={() => handleJumpToCue(cue.timestampMs)}
                        data-testid={`cue-chip-${cue.id}`}
                        className={cn(
                          'inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer',
                          isCueActive
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--surface)]'
                        )}
                      >
                        <span
                          className={cn(
                            'rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold',
                            isCueActive
                              ? 'bg-white/20 text-[var(--on-accent)]'
                              : 'bg-[var(--surface)] text-[var(--accent)]'
                          )}
                        >
                          {formatSeconds(cue.timestampMs)}
                        </span>
                        <span>
                          {preferences.language === 'ta'
                            ? t(cue.cueKey, { defaultValue: cue.fallbackCue })
                            : cue.fallbackCue}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="rounded-2xl border border-[#FDE047]/30 bg-black/35 p-5">
                <p className="max-w-prose text-base leading-relaxed text-[#FEF9C3]">
                  {t(activeLesson.transcriptKey)}
                </p>
              </div>
            </section>

            {/* Related Skills & Next Steps */}
            <section
              aria-labelledby="related-skills-heading"
              className="space-y-4 border-t border-[var(--border)] pt-6"
            >
              <h3
                id="related-skills-heading"
                className="font-display-heading text-lg font-bold text-[var(--text)]"
              >
                {t('learn.relatedSkillsHeading')}
              </h3>

              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-2.5">
                  {relatedLessons.map((related) => (
                    <Link
                      key={related.id}
                      to={`/learn?lesson=${related.id}`}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#FDE047]/35 bg-[#422006]/55 px-3.5 py-2 text-sm font-semibold text-[#FEF9C3] hover:border-[#FDE047]"
                    >
                      <span>{t(related.titleKey)}</span>
                      <span className="text-xs text-[#F5DFC2]">
                        {related.durationLabel}
                      </span>
                    </Link>
                  ))}
                </div>

                <Link
                  to={`/assess?sport=${activeLesson.sportId}&protocol=${activeLesson.protocolId}`}
                  data-testid="practice-in-assess-link"
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FACC15] via-[#F97316] to-[#DC2626] px-5 py-2.5 text-sm font-extrabold text-[#1A0A0D] shadow-[0_10px_26px_rgba(220,38,38,0.35)] transition-transform hover:-translate-y-0.5 hover:brightness-105 sm:text-base"
                >
                  <span>{t('learn.assessThisLesson')}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </section>
          </article>
        </div>

        {/* Member 5 Interactive Sports Academy, Voice Engine & SkillGraph */}
        <SportsAcademyPanel />
      </div>
    </div>
  );
}

export default LearnPage;
