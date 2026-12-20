import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BookOpen,
  CheckCircle2,
  Compass,
  Network,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { SAMPLE_LESSONS } from './sampleLessons';
import { THIRAN_SKILL_GRAPH, getRelatedNodes, searchSkillGraph } from './skillGraph';
import {
  clearLearningState,
  getLocaleCode,
  getOfflineLessonManifest,
  getRecommendedLessons,
  loadLearningState,
  markLessonCompleted,
  markLessonStep,
  recordCheckAttempt,
  type LearningProgressState,
} from './learningIntelligence';
import { thiranVoice, type VoiceStatus } from './voiceEngine';
import { cn } from '@/lib/cn';

const STAGE_LABELS = {
  see: { 'en-IN': '1 · See', 'ta-IN': '1 · பார்க்க' },
  understand: { 'en-IN': '2 · Understand', 'ta-IN': '2 · புரிய' },
  explore: { 'en-IN': '3 · Explore', 'ta-IN': '3 · ஆராய' },
  remember: { 'en-IN': '4 · Remember', 'ta-IN': '4 · நினைவுகூர' },
} as const;

export function SportsAcademyPanel() {
  const { i18n } = useTranslation();
  const locale = getLocaleCode(i18n.language);

  const [view, setView] = useState<'lessons' | 'graph'>('lessons');
  const [search, setSearch] = useState('');
  const [graphQuery, setGraphQuery] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState('sport:football');
  const [progress, setProgress] = useState<LearningProgressState>(() => loadLearningState());
  const [activeLessonId, setActiveLessonId] = useState<string>(
    () => loadLearningState().lastLessonId ?? 'L001'
  );
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>(() => thiranVoice.getStatus());

  const manifest = useMemo(() => getOfflineLessonManifest(), []);
  const recommendations = useMemo(() => getRecommendedLessons(progress), [progress]);

  const activeLesson =
    SAMPLE_LESSONS.find((l) => l.id === activeLessonId) ?? SAMPLE_LESSONS[0];
  const activeStep = activeLesson.steps[stepIdx] ?? activeLesson.steps[0];

  // Subscribe to centralized Thiran Voice & stop cleanly on unmount
  useEffect(() => {
    void thiranVoice.initialize();
    const unsub = thiranVoice.subscribe(setVoiceStatus);
    return () => {
      unsub();
      thiranVoice.stop();
    };
  }, []);

  // Stop narration cleanly when user switches language mid-narration
  useEffect(() => {
    thiranVoice.stop();
  }, [locale]);

  const filteredLessons = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return SAMPLE_LESSONS;
    return SAMPLE_LESSONS.filter(
      (l) =>
        l.id.toLowerCase().includes(q) ||
        l.title['en-IN'].toLowerCase().includes(q) ||
        l.title['ta-IN'].toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q)
    );
  }, [search]);

  const filteredNodes = useMemo(
    () => searchSkillGraph(graphQuery, locale),
    [graphQuery, locale]
  );

  const selectedNode =
    THIRAN_SKILL_GRAPH.nodes.find((n) => n.id === selectedNodeId) ??
    THIRAN_SKILL_GRAPH.nodes[0];
  const relatedNodes = useMemo(
    () => getRelatedNodes(selectedNode.id),
    [selectedNode.id]
  );

  const openLesson = (lessonId: string) => {
    thiranVoice.stop();
    setActiveLessonId(lessonId);
    const saved = progress.stepProgress[lessonId] ?? 0;
    setStepIdx(Math.min(saved, 3));
    setProgress((prev) => markLessonStep(prev, lessonId, saved));
    setView('lessons');
  };

  const handleStepSelect = (nextIdx: number) => {
    thiranVoice.stop();
    setStepIdx(nextIdx);
    setProgress((prev) => markLessonStep(prev, activeLesson.id, nextIdx));
  };

  const handleAnswer = (questionId: string, optionId: string, correctId: string) => {
    setSelectedAnswers((prev) => ({ ...prev, [questionId]: optionId }));
    const correct = optionId === correctId;
    setProgress((prev) =>
      recordCheckAttempt(prev, {
        lessonId: activeLesson.id,
        questionId,
        selectedOptionId: optionId,
        correct,
      })
    );
  };

  const handleCompleteLesson = () => {
    setProgress((prev) => markLessonCompleted(prev, activeLesson.id));
  };

  const handleSpeakStep = () => {
    void thiranVoice.speak({
      id: `${activeLesson.id}-${activeStep.id}-${locale}`,
      locale,
      text: activeStep.narration[locale],
      audioUrl: activeStep.audioAssets?.[locale],
      priority: 'normal',
      source: 'lesson',
      cooldownMs: 0,
    });
  };

  const completionPct = Math.round(
    (progress.completedLessonIds.length / SAMPLE_LESSONS.length) * 100
  );

  const check = activeStep.knowledgeCheck;
  const chosenOption = check ? selectedAnswers[check.id] : undefined;

  return (
    <section
      data-testid="member5-sports-academy"
      aria-labelledby="member5-academy-heading"
      className="space-y-6 rounded-3xl border border-[#FACC15]/35 bg-[#1B0B0E]/90 p-5 text-[#FFF8E7] shadow-2xl backdrop-blur-xl sm:p-7"
    >
      {/* Header & Honest Release Badges */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#FACC15]/20 pb-5 lg:flex-row lg:items-end">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1 rounded-full border border-[#FDE047]/45 bg-[#422006]/80 px-2.5 py-0.5 text-[#FEF08A]">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>
                {locale === 'ta-IN' ? 'மாதிரிப் பாடத் தொகுப்பு' : 'Member 5 Sample Lesson Pack'}
              </span>
            </span>
            <span className="rounded-full border border-[#FCA5A5]/45 bg-[#450A0A]/80 px-2.5 py-0.5 text-[#FECACA]">
              {locale === 'ta-IN' ? 'ஸ்டுடியோ ஒலி நிலுவையில்' : 'Studio audio pending · Speech fallback'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#86EFAC]/45 bg-[#052E16]/80 px-2.5 py-0.5 text-[#BBF7D0]">
              <WifiOff className="h-3 w-3" aria-hidden="true" />
              <span>
                {manifest.offlineTextReady
                  ? locale === 'ta-IN'
                    ? `ஆஃப்லைன் தயார் (${manifest.lessonCount}/${manifest.lessonCount})`
                    : `Offline Ready (${manifest.lessonCount}/${manifest.lessonCount})`
                  : 'Online required'}
              </span>
            </span>
          </div>

          <h2
            id="member5-academy-heading"
            className="font-display-heading text-xl font-extrabold text-[#FEF08A] sm:text-2xl"
          >
            {locale === 'ta-IN'
              ? 'திறன் கற்றல் அகாடமி & விளையாட்டு திறன் வரைபடம்'
              : 'Interactive Sports Academy & SkillGraph'}
          </h2>
          <p className="max-w-2xl text-xs leading-relaxed text-[#F1D9B5] sm:text-sm">
            {manifest.speechFallbackNote[locale]}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setView('lessons')}
            data-testid="m5-tab-lessons"
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer',
              view === 'lessons'
                ? 'bg-[#FDE047] text-[#1A0A0D]'
                : 'border border-[#FACC15]/30 bg-black/30 text-[#FEF08A] hover:bg-black/45'
            )}
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {locale === 'ta-IN'
                ? `பாடங்கள் (${progress.completedLessonIds.length}/12)`
                : `Lessons (${progress.completedLessonIds.length}/12)`}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setView('graph')}
            data-testid="m5-tab-skillgraph"
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer',
              view === 'graph'
                ? 'bg-[#EF4444] text-white'
                : 'border border-[#F87171]/35 bg-black/30 text-[#FECACA] hover:bg-black/45'
            )}
          >
            <Network className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {locale === 'ta-IN'
                ? `திறன் வரைபடம் (${THIRAN_SKILL_GRAPH.edges.length}+)`
                : `SkillGraph (${THIRAN_SKILL_GRAPH.edges.length} links)`}
            </span>
          </button>
        </div>
      </div>

      {/* Explainable Recommendations & Overall Progress */}
      {view === 'lessons' && (
        <div className="space-y-5">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-2xl border border-[#FACC15]/25 bg-black/35 p-3.5">
              <div className="flex items-center justify-between text-xs font-bold text-[#FDE047]">
                <span>{locale === 'ta-IN' ? 'பாட முன்னேற்றம்' : 'Lesson Progress'}</span>
                <span>{completionPct}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#FACC15] to-[#EF4444]"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-[#F1D9B5]">
                <span>
                  {progress.completedLessonIds.length} / {SAMPLE_LESSONS.length}{' '}
                  {locale === 'ta-IN' ? 'முடிந்தன' : 'completed'}
                </span>
                <button
                  type="button"
                  onClick={() => setProgress(clearLearningState())}
                  className="underline hover:text-[#FEF08A] cursor-pointer"
                >
                  {locale === 'ta-IN' ? 'மீட்டமை' : 'Reset'}
                </button>
              </div>
            </div>

            {recommendations.slice(0, 2).map((rec) => (
              <button
                key={`${rec.kind}-${rec.lessonId}`}
                type="button"
                onClick={() => openLesson(rec.lessonId)}
                className="rounded-2xl border border-[#F87171]/30 bg-[#2C1216]/80 p-3.5 text-left transition-colors hover:border-[#FDE047] cursor-pointer"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#FDE047]">
                  {rec.kind === 'continue'
                    ? locale === 'ta-IN' ? 'தொடரவும்' : 'Continue Learning'
                    : rec.kind === 'revise'
                      ? locale === 'ta-IN' ? 'மறுபார்வை' : 'Concept Revision'
                      : locale === 'ta-IN' ? 'அடுத்த பரிந்துரை' : 'Recommended Next'}
                </p>
                <p className="mt-0.5 text-sm font-extrabold text-white">{rec.title[locale]}</p>
                <p className="mt-1 text-[11px] text-[#F1D9B5]">{rec.reason[locale]}</p>
              </button>
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            {/* Searchable 12-Lesson Catalog */}
            <aside className="space-y-3 lg:col-span-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#FDE047]/80" aria-hidden="true" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={locale === 'ta-IN' ? 'பாடங்களைத் தேடுங்கள்...' : 'Search 12 lessons (EN / TA)...'}
                  aria-label="Search Member 5 lessons"
                  className="w-full rounded-xl border border-[#FACC15]/30 bg-black/40 py-2 pl-9 pr-3 text-xs text-white placeholder:text-[#F1D9B5]/60"
                />
              </div>

              <div className="max-h-[430px] space-y-2 overflow-y-auto pr-1">
                {filteredLessons.map((lesson) => {
                  const isActive = lesson.id === activeLesson.id;
                  const isDone = progress.completedLessonIds.includes(lesson.id);
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => openLesson(lesson.id)}
                      data-testid={`m5-lesson-${lesson.id}`}
                      className={cn(
                        'flex w-full items-start justify-between gap-2 rounded-2xl border p-3 text-left transition-colors cursor-pointer',
                        isActive
                          ? 'border-[#FDE047] bg-[#3B1914] text-white'
                          : 'border-white/10 bg-black/30 text-[#F8EFE2] hover:border-[#FACC15]/40'
                      )}
                    >
                      <div>
                        <p className="text-[10px] font-bold uppercase text-[#FDE047]">
                          {lesson.id} · {lesson.category} · {lesson.estimatedMinutes}m
                        </p>
                        <p className="mt-0.5 text-xs font-extrabold">{lesson.title[locale]}</p>
                      </div>
                      {isDone && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#86EFAC]" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Interactive See -> Understand -> Explore -> Remember Player */}
            <div className="space-y-4 rounded-2xl border border-[#FACC15]/30 bg-[#140709]/90 p-5 lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FCA5A5]">
                    {activeLesson.id} · v{activeLesson.version} · {activeLesson.reviewStatus.toUpperCase()}
                  </p>
                  <h3 className="font-display-heading mt-0.5 text-xl font-extrabold text-[#FEF08A]">
                    {activeLesson.title[locale]}
                  </h3>
                  <p className="mt-1 text-xs text-[#F1D9B5]">{activeLesson.description[locale]}</p>
                </div>

                {progress.completedLessonIds.includes(activeLesson.id) && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#052E16] px-2.5 py-1 text-[11px] font-bold text-[#86EFAC]">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{locale === 'ta-IN' ? 'முடிந்தது' : 'Completed'}</span>
                  </span>
                )}
              </div>

              {/* 4-Stage Stepper */}
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {activeLesson.steps.map((st, idx) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => handleStepSelect(idx)}
                    data-testid={`m5-stage-${st.stage}`}
                    className={cn(
                      'rounded-xl border px-2.5 py-2 text-xs font-extrabold transition-colors cursor-pointer',
                      idx === stepIdx
                        ? 'border-[#FDE047] bg-[#FDE047] text-[#1A0A0D]'
                        : 'border-white/15 bg-white/5 text-[#FFF8E7]/85 hover:border-[#FDE047]/50'
                    )}
                  >
                    {STAGE_LABELS[st.stage][locale]}
                  </button>
                ))}
              </div>

              {/* Active Step Explanation & Transcript */}
              <div className="space-y-3 rounded-2xl border border-[#F87171]/25 bg-black/35 p-4">
                <h4 className="text-sm font-extrabold text-white">{activeStep.title[locale]}</h4>
                <p className="text-sm leading-relaxed text-[#FFF3D6]">
                  {activeStep.explanation[locale]}
                </p>

                {/* Centralized Thiran Voice Bar */}
                <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3 text-xs">
                  <button
                    type="button"
                    onClick={handleSpeakStep}
                    data-testid="m5-voice-listen"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#FDE047] px-3 py-1.5 font-extrabold text-[#1A0A0D] cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{locale === 'ta-IN' ? 'கேளுங்கள்' : 'Listen'}</span>
                  </button>

                  {voiceStatus.speaking && (
                    <button
                      type="button"
                      onClick={() =>
                        voiceStatus.paused ? thiranVoice.resume() : thiranVoice.pause()
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-white/25 bg-white/10 px-2.5 py-1.5 font-bold text-white cursor-pointer"
                    >
                      {voiceStatus.paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                      <span>{voiceStatus.paused ? 'Resume' : 'Pause'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => thiranVoice.stop()}
                    className="inline-flex items-center gap-1 rounded-xl border border-white/25 bg-white/10 px-2.5 py-1.5 font-bold text-white cursor-pointer"
                  >
                    <Square className="h-3 w-3" aria-hidden="true" />
                    <span>Stop</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void thiranVoice.replay()}
                    className="inline-flex items-center gap-1 rounded-xl border border-white/25 bg-white/10 px-2.5 py-1.5 font-bold text-white cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Replay</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => thiranVoice.setMuted(!voiceStatus.muted)}
                    aria-pressed={voiceStatus.muted}
                    className="inline-flex items-center gap-1 rounded-xl border border-white/25 bg-white/10 px-2.5 py-1.5 font-bold text-white cursor-pointer"
                  >
                    {voiceStatus.muted ? <VolumeX className="h-3.5 w-3.5 text-[#FCA5A5]" /> : <Volume2 className="h-3.5 w-3.5 text-[#86EFAC]" />}
                    <span>{voiceStatus.muted ? 'Muted' : 'Mute'}</span>
                  </button>

                  <select
                    aria-label="Narration speed"
                    value={voiceStatus.rate}
                    onChange={(e) => thiranVoice.setRate(Number(e.target.value))}
                    className="rounded-lg border border-white/20 bg-[#231014] px-2 py-1 text-[11px] font-bold text-white"
                  >
                    <option value={0.8}>0.8x</option>
                    <option value={1}>1.0x</option>
                    <option value={1.25}>1.25x</option>
                  </select>
                </div>

                {voiceStatus.notice && (
                  <p role="status" className="rounded-lg border border-[#FDE047]/35 bg-[#422006]/60 px-3 py-1.5 text-[11px] text-[#FEF08A]">
                    {voiceStatus.notice}
                  </p>
                )}
              </div>

              {/* Interactive Knowledge Check */}
              {check && (
                <div
                  data-testid="m5-knowledge-check"
                  className="space-y-2.5 rounded-2xl border border-[#FDE047]/35 bg-[#2A140B]/70 p-4"
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FDE047]">
                    {locale === 'ta-IN' ? 'புரிதல் கேள்வி' : 'Knowledge Check'}
                  </p>
                  <p className="text-sm font-bold text-white">{check.prompt[locale]}</p>
                  <div className="space-y-2">
                    {check.options.map((opt) => {
                      const picked = chosenOption === opt.id;
                      const isCorrect = opt.id === check.correctOptionId;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleAnswer(check.id, opt.id, check.correctOptionId)}
                          className={cn(
                            'flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer',
                            picked && isCorrect
                              ? 'border-[#86EFAC] bg-[#052E16] text-[#DCFCE7]'
                              : picked && !isCorrect
                                ? 'border-[#FCA5A5] bg-[#450A0A] text-[#FEE2E2]'
                                : 'border-white/20 bg-black/35 text-white hover:border-[#FDE047]/60'
                          )}
                        >
                          <span>{opt.label[locale]}</span>
                          {picked &&
                            (isCorrect ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#86EFAC]" aria-hidden="true" />
                            ) : (
                              <XCircle className="h-4 w-4 shrink-0 text-[#FCA5A5]" aria-hidden="true" />
                            ))}
                        </button>
                      );
                    })}
                  </div>
                  {chosenOption && (
                    <p
                      role="status"
                      className="rounded-xl bg-black/40 p-2.5 text-xs leading-relaxed text-[#FEF08A]"
                    >
                      {check.explanation[locale]}
                    </p>
                  )}
                </div>
              )}

              {/* Navigation & Complete */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={stepIdx === 0}
                  onClick={() => handleStepSelect(Math.max(0, stepIdx - 1))}
                  className="rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
                >
                  {locale === 'ta-IN' ? 'முந்தையது' : 'Previous'}
                </button>
                <div className="flex gap-2">
                  {stepIdx < activeLesson.steps.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => handleStepSelect(stepIdx + 1)}
                      className="rounded-xl bg-[#FDE047] px-5 py-2 text-xs font-extrabold text-[#1A0A0D] cursor-pointer"
                    >
                      {locale === 'ta-IN' ? 'தொடரவும்' : 'Continue'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleCompleteLesson}
                      data-testid="m5-complete-lesson"
                      className="rounded-xl bg-[#86EFAC] px-5 py-2 text-xs font-extrabold text-[#052E16] cursor-pointer"
                    >
                      {locale === 'ta-IN' ? 'பாடத்தை முடிக்கவும்' : 'Mark Lesson Complete'}
                    </button>
                  )}
                </div>
              </div>

              {/* Source References */}
              {activeLesson.references.length > 0 && (
                <p className="border-t border-white/10 pt-2.5 text-[11px] text-[#F1D9B5]/85">
                  Source:{' '}
                  {activeLesson.references.map((r) => `${r.title} (${r.source})`).join(' · ')}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Searchable Bilingual Sports Knowledge Graph (SkillGraph) */}
      {view === 'graph' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[240px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#FCA5A5]" aria-hidden="true" />
              <input
                value={graphQuery}
                onChange={(e) => setGraphQuery(e.target.value)}
                placeholder={
                  locale === 'ta-IN'
                    ? 'விளையாட்டு அல்லது இயக்கக் கருத்தைத் தேடுங்கள்...'
                    : 'Search 10 sports, 12 concepts, and lessons...'
                }
                aria-label="Search sports knowledge graph"
                className="w-full rounded-xl border border-[#F87171]/35 bg-black/40 py-2 pl-9 pr-3 text-xs text-white"
              />
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[#F1D9B5]">
              <Compass className="h-3.5 w-3.5 text-[#FDE047]" aria-hidden="true" />
              <span>
                {locale === 'ta-IN'
                  ? 'ஆர்வ அடிப்படையிலான ஆய்வு மட்டுமே'
                  : 'Interest-led exploration · No talent prediction'}
              </span>
            </span>
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            <div className="flex max-h-80 flex-wrap content-start gap-2 overflow-y-auto pr-1 lg:col-span-7">
              {filteredNodes.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className={cn(
                    'rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer',
                    node.id === selectedNode.id
                      ? 'border-[#FDE047] bg-[#FDE047] text-[#1A0A0D]'
                      : node.type === 'sport'
                        ? 'border-[#FCA5A5]/35 bg-[#3B1318] text-[#FECACA]'
                        : node.type === 'lesson'
                          ? 'border-[#86EFAC]/35 bg-[#052E16]/70 text-[#BBF7D0]'
                          : 'border-[#FACC15]/30 bg-black/35 text-[#FEF08A]'
                  )}
                >
                  {node.title[locale]}
                </button>
              ))}
            </div>

            <div className="space-y-3 rounded-2xl border border-[#FACC15]/30 bg-black/40 p-4 lg:col-span-5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#FDE047]">
                {selectedNode.type}
              </p>
              <h3 className="text-lg font-extrabold text-white">{selectedNode.title[locale]}</h3>
              <p className="text-xs leading-relaxed text-[#F1D9B5]">
                {selectedNode.description[locale]}
              </p>
              <div className="space-y-1.5 border-t border-white/10 pt-3">
                <p className="text-[11px] font-bold text-[#FCA5A5]">
                  {locale === 'ta-IN'
                    ? `இணைக்கப்பட்டவை (${relatedNodes.length})`
                    : `Connected nodes (${relatedNodes.length})`}
                </p>
                {relatedNodes.map((rel, i) => (
                  <button
                    key={`${rel.node.id}-${i}`}
                    type="button"
                    onClick={() => {
                      if (rel.node.type === 'lesson') {
                        openLesson(rel.node.id.replace('lesson:', ''));
                      } else {
                        setSelectedNodeId(rel.node.id);
                      }
                    }}
                    className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-left text-xs text-white hover:border-[#FDE047]/60 cursor-pointer"
                  >
                    <span>{rel.node.title[locale]}</span>
                    <span className="font-mono text-[10px] text-[#FDE047]">{rel.relationship}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
