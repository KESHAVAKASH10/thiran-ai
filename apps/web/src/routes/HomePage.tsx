import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Camera,
  CheckCircle2,
  Compass,
  FileCheck2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAppContext } from '@/context/AppContext';
import { createSampleReceipt } from '@/adapters/sampleData';
import { createSampleVisualizationFixture } from '@/adapters/sampleVisualizationFixture';
import { MovementExplorer2D } from '@/components/visualization/MovementExplorer2D';
import { MotionTimeline } from '@/components/visualization/MotionTimeline';
import { useMovementPlayback } from '@/components/visualization/useMovementPlayback';
import { HeroSportsVideo } from '@/components/home/HeroSportsVideo';
import {
  FEATURE_DECK_CARDS,
  FeatureDeckCard,
} from '@/components/home/StackedLayerDeck';
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from '@/components/ui/Tabs';
import { cn } from '@/lib/cn';

type SampleStageId = 'camera' | 'movement' | 'evidence';

export default function HomePage() {
  const { t } = useTranslation();
  const { effectiveReducedMotion, recoverableSession } = useAppContext();

  const [sampleStage, setSampleStage] = useState<SampleStageId>('camera');

  const sampleReceipt = useMemo(() => createSampleReceipt(), []);
  const sampleVizPayload = useMemo(
    () => createSampleVisualizationFixture('sprint', 'proto_sprint_drive'),
    []
  );
  const samplePlayback = useMovementPlayback(sampleVizPayload, { initialPlaying: false });

  const handleSampleStageChange = (value: string) => {
    const nextStage = value as SampleStageId;
    setSampleStage(nextStage);
    if (nextStage === 'movement') {
      if (!effectiveReducedMotion) {
        samplePlayback.play();
      }
    } else {
      samplePlayback.pause();
    }
  };

  const handleJumpToSample = () => {
    const el = document.getElementById('sample-session');
    if (el) {
      el.scrollIntoView({
        behavior: effectiveReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  };

  return (
    <div className="thiran-home-sports-canvas text-[#F4F7FC]">
      {/* Full-bleed Background Sports Video Hero (10 clips: camera, push-up, pull-up, squat, vertical jump, sprint, badminton, football, cricket, kabaddi) */}
      <HeroSportsVideo>
        <motion.div
          initial={effectiveReducedMotion ? false : { opacity: 0, y: 20 }}
          animate={effectiveReducedMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-2xl"
        >
          <span className="thiran-glass-btn inline-flex w-fit items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F4F8FF]">
            <Sparkles className="h-3.5 w-3.5 text-[#C6F36C]" aria-hidden="true" />
            {t('home.heroEyebrow')}
          </span>

          <h1 className="font-display-heading mt-4 text-2xl font-extrabold leading-[1.16] text-white drop-shadow-[0_2px_18px_rgba(0,0,0,0.65)] sm:text-4xl lg:text-[2.75rem]">
            {t('home.heroHeadline')}
          </h1>

          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#E6EFFB] drop-shadow-[0_1px_10px_rgba(0,0,0,0.65)] sm:text-base">
            {t('home.heroSubcopy')}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              to="/assess"
              className="thiran-glass-btn-lime inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-6 py-2.5 text-sm font-extrabold"
            >
              <span>{t('home.ctaStartAssessment')}</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>

            <Link
              to="/discover"
              className="thiran-glass-btn inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-6 py-2.5 text-sm font-bold text-white"
            >
              <span>{t('home.ctaExploreSports')}</span>
            </Link>
          </div>
        </motion.div>
      </HeroSportsVideo>

      {/* Quick Start Intent Chooser (colorful cards over sports-field markings) */}
      <section
        aria-labelledby="intent-heading"
        className="relative overflow-x-clip py-8 sm:py-12"
      >
        {/* Decorative stadium court arcs in background */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 280"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
          preserveAspectRatio="xMidYMid slice"
        >
          <circle cx="600" cy="140" r="110" fill="none" stroke="#A8E6BC" strokeWidth="1.8" />
          <line x1="600" y1="0" x2="600" y2="280" stroke="#A8E6BC" strokeWidth="1.4" strokeDasharray="8 8" />
          <circle cx="80" cy="140" r="150" fill="none" stroke="#FDE047" strokeWidth="1.4" />
          <circle cx="1120" cy="140" r="150" fill="none" stroke="#67E8F9" strokeWidth="1.4" />
        </svg>

        <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
          <div className="rounded-3xl border border-[#2D6E60]/70 bg-gradient-to-br from-[#0F2F2A]/95 via-[#143E37]/92 to-[#1A5147]/92 p-5 text-white shadow-xl backdrop-blur-sm sm:p-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 sm:mb-5">
            <div>
              <h2
                id="intent-heading"
                className="font-display-heading text-lg font-bold text-white sm:text-xl"
              >
                {t('home.intentHeading')}
              </h2>
              <p className="mt-0.5 text-xs text-[#BEE6DC] sm:text-sm">
                {t('home.intentSubcopy')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              to="/discover"
              className="group flex flex-col justify-between rounded-2xl border border-[#A5DFC0] bg-[#E8F8EF] p-4 text-[#0E2B22] transition-transform hover:-translate-y-0.5"
            >
              <div>
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#102C24] text-[#A8E6BC]">
                  <Compass className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-sm font-bold text-[#0E2B22] sm:text-base">
                  {t('home.intentExplore')}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#244B3D] sm:text-sm">
                  {t('home.intentExploreDesc')}
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#10533C]">
                <span>{t('nav.discover')}</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </Link>

            <button
              type="button"
              onClick={handleJumpToSample}
              className="group flex flex-col justify-between rounded-2xl border border-[#B5CEFA] bg-[#EBF2FF] p-4 text-left text-[#102142] transition-transform hover:-translate-y-0.5 cursor-pointer"
            >
              <div>
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B1324] text-[#C6F36C]">
                  <Activity className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-sm font-bold text-[#102142] sm:text-base">
                  {t('home.intentSample')}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#2D436B] sm:text-sm">
                  {t('home.intentSampleDesc')}
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#1B4A9B]">
                <span>{t('home.sampleControlMovement')}</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </button>

            <Link
              to="/assess"
              className="group flex flex-col justify-between rounded-2xl border border-[#F5C6A5] bg-[#FFF1E4] p-4 text-[#2E160A] transition-transform hover:-translate-y-0.5"
            >
              <div>
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#9D3E1B] text-white">
                  <Camera className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-sm font-bold text-[#2E160A] sm:text-base">
                  {t('home.intentAssess')}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#613824] sm:text-sm">
                  {t('home.intentAssessDesc')}
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#9D3E1B]">
                <span>{t('nav.assess')}</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </Link>

            <Link
              to="/learn"
              className="group flex flex-col justify-between rounded-2xl border border-[#CEBFF5] bg-[#F2ECFF] p-4 text-[#1B1136] transition-transform hover:-translate-y-0.5"
            >
              <div>
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#5132A8] text-white">
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-sm font-bold text-[#1B1136] sm:text-base">
                  {t('home.intentLearn')}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#483873] sm:text-sm">
                  {t('home.intentLearnDesc')}
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#5132A8]">
                <span>{t('nav.learn')}</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </Link>
          </div>

          {recoverableSession && (
            <div className="mt-4">
              <Link
                to="/assess?resume=1"
                className="flex flex-col gap-3 rounded-2xl border border-[#C6F36C]/50 bg-[#0B1324]/70 p-4 text-white transition-colors hover:bg-[#0B1324] sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="flex items-start gap-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#C6F36C] text-[#09111F]">
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-white">{t('home.intentResume')}</p>
                    <p className="text-xs text-[#C7D8F2]">{t('home.intentResumeDesc')}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C6F36C]">
                  <span>{t('assess.actions.recheckSetup')}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </Link>
            </div>
          )}
        </div>
        </div>
      </section>

      {/* Editorial "See how Thiran works" interactive sample demonstration over court markings */}
      <section
        id="sample-session"
        aria-labelledby="how-it-works-title"
        className="thiran-court-motif relative overflow-x-clip border-y border-white/15 py-10 sm:py-14"
      >
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#C6F36C]">
                {t('home.howItWorksEyebrow')}
              </p>
              <h2
                id="how-it-works-title"
                className="font-display-heading mt-1 text-xl font-bold text-white sm:text-2xl"
              >
                {t('home.howItWorksTitle')}
              </h2>
              <p className="mt-0.5 text-xs text-[#C7E5DA] sm:text-sm">
                {t('home.howItWorksSubtitle')}
              </p>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A8E6BC]/40 bg-[#09111E]/65 px-3.5 py-1.5 text-xs font-bold text-[#E8F8EF] shadow-xs backdrop-blur-sm">
              <ShieldCheck className="h-3.5 w-3.5 text-[#C6F36C]" aria-hidden="true" />
              <span>{t('home.sampleSessionBadge')}</span>
            </span>
          </div>

          <TabsRoot
            value={sampleStage}
            onValueChange={handleSampleStageChange}
            className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start"
          >
            {/* Controls placed UNDER preview on mobile (order-2), left column on desktop (lg:order-1) */}
            <div className="order-2 lg:order-1 lg:col-span-5">
              <TabsList
                aria-label={t('home.howItWorksTitle')}
                className="flex w-full flex-col items-stretch gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-2.5"
              >
                <TabsTrigger
                  value="camera"
                  className={cn(
                    'flex w-full items-start justify-start gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors',
                    sampleStage === 'camera'
                      ? 'border-transparent bg-[var(--accent)] text-[var(--on-accent)]'
                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--surface)]'
                  )}
                >
                  <Camera className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="block text-sm font-bold">
                      {t('home.sampleControlCamera')}
                    </span>
                    <span
                      className={cn(
                        'mt-0.5 block text-xs leading-snug',
                        sampleStage === 'camera' ? 'opacity-90' : 'text-[var(--text-muted)]'
                      )}
                    >
                      {t('home.sampleStageCameraTitle')}
                    </span>
                  </div>
                </TabsTrigger>

                <TabsTrigger
                  value="movement"
                  className={cn(
                    'flex w-full items-start justify-start gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors',
                    sampleStage === 'movement'
                      ? 'border-transparent bg-[var(--accent)] text-[var(--on-accent)]'
                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--surface)]'
                  )}
                >
                  <Activity className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="block text-sm font-bold">
                      {t('home.sampleControlMovement')}
                    </span>
                    <span
                      className={cn(
                        'mt-0.5 block text-xs leading-snug',
                        sampleStage === 'movement' ? 'opacity-90' : 'text-[var(--text-muted)]'
                      )}
                    >
                      {t('home.sampleStageMovementTitle')}
                    </span>
                  </div>
                </TabsTrigger>

                <TabsTrigger
                  value="evidence"
                  className={cn(
                    'flex w-full items-start justify-start gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors',
                    sampleStage === 'evidence'
                      ? 'border-transparent bg-[var(--accent)] text-[var(--on-accent)]'
                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--surface)]'
                  )}
                >
                  <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="block text-sm font-bold">
                      {t('home.sampleControlEvidence')}
                    </span>
                    <span
                      className={cn(
                        'mt-0.5 block text-xs leading-snug',
                        sampleStage === 'evidence' ? 'opacity-90' : 'text-[var(--text-muted)]'
                      )}
                    >
                      {t('home.sampleStageEvidenceTitle')}
                    </span>
                  </div>
                </TabsTrigger>
              </TabsList>
            </div>

            {/* Interactive Preview Stage: ABOVE controls on mobile (order-1), right column on desktop */}
            <div className="order-1 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4 shadow-sm lg:order-2 lg:col-span-7">
              <TabsContent value="camera" className="focus:outline-none">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#166534]/12 px-3 py-1 text-xs font-bold text-[var(--status-positive)]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>READY_OK</span>
                    </span>
                    <span className="text-xs font-semibold text-[var(--text-muted)]">
                      {t('reasons.READY_OK')}
                    </span>
                  </div>

                  <MovementExplorer2D
                    payload={sampleVizPayload}
                    playback={samplePlayback}
                    overrideFrame={sampleVizPayload.frames[0]}
                    showFramingGuide={true}
                    compact={true}
                  />

                  <div>
                    <h3 className="text-base font-bold text-[var(--text)]">
                      {t('home.sampleStageCameraTitle')}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
                      {t('home.sampleStageCameraDesc')}
                    </p>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="movement" className="focus:outline-none">
                <div className="space-y-3">
                  <MovementExplorer2D
                    payload={sampleVizPayload}
                    playback={samplePlayback}
                    highlightedJoints={['left_knee', 'left_ankle', 'left_hip']}
                    compact={true}
                  />

                  <MotionTimeline payload={sampleVizPayload} playback={samplePlayback} compact={true} />

                  <div>
                    <h3 className="text-base font-bold text-[var(--text)]">
                      {t('home.sampleStageMovementTitle')}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
                      {t('home.sampleStageMovementDesc')}
                    </p>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="evidence" className="focus:outline-none">
                <div className="space-y-3">
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                        {t('assess.explainHeading')}
                      </p>
                      <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-xs font-bold text-[var(--text)]">
                        {t('assess.drawer.readinessScore')}: {sampleReceipt.readinessScore}%
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold leading-relaxed text-[var(--text)]">
                      {t('samples.summarySprint')}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {sampleReceipt.timeline.map((marker) => (
                      <div
                        key={marker.id}
                        className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs"
                      >
                        <span className="font-semibold text-[var(--text)]">
                          {t(marker.phaseKey, { defaultValue: marker.fallbackLabel })}
                        </span>
                        <span
                          className={cn(
                            'font-mono font-bold',
                            marker.status === 'good'
                              ? 'text-[var(--status-positive)]'
                              : 'text-[var(--status-warning)]'
                          )}
                        >
                          {(marker.timestampMs / 1000).toFixed(1)}s
                        </span>
                      </div>
                    ))}
                  </div>

                  <ul className="space-y-1.5">
                    {sampleReceipt.observations.map((obs) => (
                      <li
                        key={obs.id}
                        className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[var(--text)] sm:text-sm">
                            {t(obs.labelKey, { defaultValue: obs.fallbackLabel })}
                          </span>
                          <span className="font-mono text-xs text-[var(--text-muted)]">
                            {(obs.timestampMs / 1000).toFixed(1)}s · {Math.round(obs.confidence * 100)}%
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
                          {t(obs.summaryKey, { defaultValue: obs.fallbackSummary })}
                        </p>
                      </li>
                    ))}
                  </ul>

                  <div>
                    <h3 className="text-base font-bold text-[var(--text)]">
                      {t('home.sampleStageEvidenceTitle')}
                    </h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
                      {t('home.sampleStageEvidenceDesc')}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <Link
                      to="/assess?mode=sample&stage=evidence"
                      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--on-accent)] transition-opacity hover:opacity-92 sm:text-sm"
                    >
                      <span>{t('home.sampleActionOpenAssess')}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>

                    <Link
                      to="/discover"
                      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--text)] transition-colors hover:bg-[var(--bg)] sm:text-sm"
                    >
                      <span>{t('home.sampleActionOpenDiscover')}</span>
                    </Link>
                  </div>
                </div>
              </TabsContent>
            </div>
          </TabsRoot>
        </div>
      </section>

      {/* Four Feature Entrances — sticky stacked cards (overflow-x-clip preserves sticky stacking up/down!) */}
      <section
        aria-labelledby="entrances-heading"
        className="thiran-track-lanes-bg relative overflow-x-clip py-12 sm:py-16"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <motion.div
            initial={effectiveReducedMotion ? false : { opacity: 0, y: 16 }}
            whileInView={effectiveReducedMotion ? undefined : { opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.25 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="mb-8 sm:mb-10"
          >
            <h2
              id="entrances-heading"
              className="font-display-heading text-xl font-bold text-white sm:text-3xl"
            >
              {t('home.entrancesHeading')}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-[#C9D6EC] sm:text-base">
              {t('home.entrancesSubcopy')}
            </p>
          </motion.div>

          <div className="relative space-y-12 pb-24 sm:space-y-20 sm:pb-32">
            {FEATURE_DECK_CARDS.map((card, idx) => (
              <FeatureDeckCard key={card.id} card={card} layerIndex={idx} />
            ))}
          </div>
        </div>
      </section>

      {/* Access & Privacy Footer */}
      <footer className="border-t border-white/15 bg-[#0A1320]/90 py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="thiran-glass-panel rounded-3xl p-6 text-white sm:p-8">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-[#C6F36C]" aria-hidden="true" />
              <div>
                <h2 className="font-display-heading text-lg font-extrabold text-white sm:text-xl">
                  {t('home.privacyHeading')}
                </h2>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#CBD9EE]">
                  {t('home.privacyBody')}
                </p>
                <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <li className="rounded-xl border border-[#8BD4AE]/40 bg-[#0E2920]/70 px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-[#E4F6EC]">
                    {t('home.privacyPoint1')}
                  </li>
                  <li className="rounded-xl border border-[#9CC0F9]/40 bg-[#0F2147]/70 px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-[#E8F1FF]">
                    {t('home.privacyPoint2')}
                  </li>
                  <li className="rounded-xl border border-[#CBB8F4]/40 bg-[#26164A]/70 px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-[#F2ECFF]">
                    {t('home.privacyPoint3')}
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
