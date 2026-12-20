import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Dumbbell,
  MessageCircle,
  Play,
  Plus,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Upload,
  Volume2,
} from 'lucide-react';
import type { AssessmentRuleMode } from '@thiran/contracts';
import { useAppContext } from '@/context/AppContext';
import { thiranVoice } from '@/features/member5/voiceEngine';
import {
  CORRECTIVE_DRILLS,
  computeBeforeAfterComparison,
} from '@/features/scoutTrainer/personalTrainerService';
import {
  CRICKET_DRILLS,
  evaluateCricketDrill,
  type CricketDrillEvaluation,
} from '@/features/scoutTrainer/cricketDrills';
import {
  buildCourseShareWhatsAppUrl,
  deleteCustomCourse,
  importCourseByShareCode,
  listCustomCourses,
  saveCustomCourse,
  type CustomCourse,
  type CustomCourseStep,
} from '@/features/scoutTrainer/scoutService';
import { cn } from '@/lib/cn';

const COURSE_EXERCISES = [
  { sportId: 'squat', protocolId: 'proto_squat_depth', label: 'Squat (Live Camera)' },
  { sportId: 'pushup', protocolId: 'proto_pushup_form', label: 'Push-Up (Live Camera)' },
  { sportId: 'pullup', protocolId: 'proto_pullup_rep', label: 'Pull-Up (Live Camera)' },
  { sportId: 'vertical_jump', protocolId: 'proto_vertical_jump', label: 'Vertical Jump (Live Camera)' },
  { sportId: 'sprint', protocolId: 'proto_sprint_drive', label: 'Sprint Drive (Live Camera)' },
  { sportId: 'cricket_batting', protocolId: 'proto_squat_depth', label: 'Cricket — Batting Stance & Drive' },
  { sportId: 'cricket_bowling', protocolId: 'proto_sprint_drive', label: 'Cricket — Bowling Stride & Seam (Video)' },
  { sportId: 'football', protocolId: 'proto_sprint_drive', label: 'Football — Dribble Footwork' },
  { sportId: 'badminton', protocolId: 'proto_squat_depth', label: 'Badminton — Split-Step Lunge' },
  { sportId: 'kabaddi', protocolId: 'proto_squat_depth', label: 'Kabaddi — Raid Low-Stance' },
];

export default function TrainerCoursesPage() {
  const { currentProfile, dbResults, preferences } = useAppContext();
  const isTamil = preferences.language === 'ta';

  const [selectedSport, setSelectedSport] = useState('squat');
  const [cricketCategory, setCricketCategory] = useState<'all' | 'batting' | 'bowling'>('all');
  const [cricketAttempts, setCricketAttempts] = useState<Record<string, { completed: number; successful: number }>>({});
  const [cricketEval, setCricketEval] = useState<CricketDrillEvaluation | null>(null);
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string>('');
  const [uploadedFileName, setUploadedFileName] = useState<string>('');

  // Custom courses
  const [courses, setCourses] = useState<CustomCourse[]>([]);
  const [courseTitle, setCourseTitle] = useState('');
  const [courseSport, setCourseSport] = useState('squat');
  const [courseDifficulty, setCourseDifficulty] = useState<'beginner' | 'advanced' | 'custom'>('custom');
  const [coachNote, setCoachNote] = useState('');
  const [isShared, setIsShared] = useState(true);
  const [draftSteps, setDraftSteps] = useState<CustomCourseStep[]>([
    {
      id: 'step-1',
      sportId: 'squat',
      protocolId: 'proto_squat_depth',
      label: 'Squat',
      goalReps: 15,
      sets: 2,
      ruleMode: 'strict',
      notes: 'Full depth control',
    },
  ]);
  const [importCode, setImportCode] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const loadCourses = useCallback(async () => {
    const list = await listCustomCourses(currentProfile.id);
    setCourses(list);
  }, [currentProfile.id]);

  useEffect(() => {
    void loadCourses();
    return () => {
      if (uploadedVideoUrl) URL.revokeObjectURL(uploadedVideoUrl);
    };
  }, [loadCourses, uploadedVideoUrl]);

  const activeDrill = useMemo(
    () => CORRECTIVE_DRILLS.find((d) => d.sportId === selectedSport) ?? CORRECTIVE_DRILLS[0],
    [selectedSport]
  );

  const beforeAfter = useMemo(
    () => computeBeforeAfterComparison(dbResults, selectedSport),
    [dbResults, selectedSport]
  );

  const handleSpeakCue = () => {
    void thiranVoice.speak({
      id: `trainer-cue-${activeDrill.id}`,
      text: isTamil ? activeDrill.cueTa : activeDrill.cue,
      locale: isTamil ? 'ta-IN' : 'en-IN',
      priority: 'important',
      source: 'lesson',
    });
  };

  const handleVideoPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (uploadedVideoUrl) URL.revokeObjectURL(uploadedVideoUrl);
    setUploadedVideoUrl(URL.createObjectURL(file));
    setUploadedFileName(file.name);
  };

  const addDraftStep = () => {
    const first = COURSE_EXERCISES[0];
    setDraftSteps((prev) => [
      ...prev,
      {
        id: `step-${Date.now()}`,
        sportId: first.sportId,
        protocolId: first.protocolId,
        label: first.label,
        goalReps: 12,
        sets: 2,
        ruleMode: 'practice',
        notes: '',
        needsVideoReview: false,
      },
    ]);
  };

  const updateDraftStep = (id: string, patch: Partial<CustomCourseStep>) => {
    setDraftSteps((prev) =>
      prev.map((st) => (st.id === id ? { ...st, ...patch } : st))
    );
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!courseTitle.trim() || draftSteps.length === 0) {
      setFeedback({ kind: 'err', text: 'Give your course a title and at least one drill.' });
      return;
    }
    const res = await saveCustomCourse({
      ownerId: currentProfile.id,
      title: courseTitle,
      sportId: courseSport,
      difficulty: courseDifficulty,
      coachNote,
      isShared,
      steps: draftSteps,
    });
    if (!res.ok || !res.course) {
      setFeedback({ kind: 'err', text: res.error || 'Could not save course.' });
      return;
    }
    setFeedback({
      kind: 'ok',
      text: `Course "${res.course.title}" saved (${res.syncedRemote ? 'Synced to Supabase' : 'Saved locally on device'}) · Code: ${res.course.shareCode}`,
    });
    setCourseTitle('');
    setCoachNote('');
    await loadCourses();
  };

  const handleImportCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await importCourseByShareCode(importCode, currentProfile.id);
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error || 'Could not import course.' });
      return;
    }
    setFeedback({ kind: 'ok', text: `Imported "${res.course?.title}" into your courses!` });
    setImportCode('');
    await loadCourses();
  };

  return (
    <div
      data-testid="trainer-courses-page"
      className="min-h-[calc(100vh-4rem)] w-full bg-gradient-to-br from-[#120F24] via-[#1B1330] to-[#0D2129] px-4 py-8 text-white sm:px-6"
    >
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="rounded-3xl border border-[#A78BFA]/40 bg-[#15122A]/85 p-6 shadow-xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C6F36C]/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#C6F36C]">
            <Dumbbell className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Personal Trainer &amp; Custom Courses</span>
          </span>
          <h1 className="font-display-heading mt-2 text-2xl font-extrabold sm:text-3xl">
            Fix Mistakes, Track Before vs. After &amp; Build Your Own Course
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#D4D0EE]">
            Built for athletes training without an expensive full-time coach. Follow guided corrective drills, compare your first session to your latest, or upload a video clip when camera pose cannot inspect micro-skills like seam position.
          </p>
        </header>

        {feedback && (
          <div
            role={feedback.kind === 'err' ? 'alert' : 'status'}
            className={cn(
              'rounded-xl border px-4 py-2.5 text-xs font-bold',
              feedback.kind === 'ok'
                ? 'border-[#34D399]/50 bg-[#064E3B]/70 text-[#A7F3D0]'
                : 'border-[#FCA5A5]/50 bg-[#7F1D1D]/70 text-[#FECACA]'
            )}
          >
            {feedback.text}
          </div>
        )}

        {/* Section 1: Personal Trainer + Before/After Comparison + Video Upload Fallback */}
        <section className="space-y-4 rounded-3xl border border-white/15 bg-black/25 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display-heading text-lg font-extrabold text-white">
              Personal Trainer &amp; Before / After Delta
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {CORRECTIVE_DRILLS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedSport(d.sportId)}
                  className={cn(
                    'rounded-xl border px-3 py-1.5 text-xs font-bold capitalize cursor-pointer',
                    selectedSport === d.sportId
                      ? 'border-[#C6F36C] bg-[#C6F36C] text-[#09111F]'
                      : 'border-white/15 bg-white/5 text-[#D4D0EE] hover:bg-white/15'
                  )}
                >
                  {d.sportId.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            {/* Suggested Corrective Drill */}
            <div className="space-y-3 rounded-2xl border border-[#A78BFA]/35 bg-[#1B1738]/90 p-5 lg:col-span-6">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#C4B5FD]">
                Common Mistake Detected
              </p>
              <p className="text-base font-extrabold text-white">
                {isTamil ? activeDrill.mistakeLabelTa : activeDrill.mistakeLabel}
              </p>
              <div className="rounded-xl border border-white/10 bg-black/25 p-3.5">
                <p className="text-[11px] font-bold uppercase text-[#C6F36C]">
                  Recommended Drill: {isTamil ? activeDrill.drillNameTa : activeDrill.drillName}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#E2E8F0]">
                  {isTamil ? activeDrill.cueTa : activeDrill.cue}
                </p>
              </div>

              {activeDrill.requiresVideoUpload ? (
                <div className="space-y-3 rounded-xl border border-[#F5C451]/45 bg-[#473308]/40 p-4">
                  <p className="text-xs font-bold text-[#FEF08A]">
                    Micro-skill limit: Single-camera pose cannot verify ball seam position or wrist spin. Upload a short clip for coach review instead.
                  </p>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#F5C451] px-4 py-2 text-xs font-black text-[#2B1608]">
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>Upload Video Clip for Review</span>
                    <input
                      type="file"
                      accept="video/*"
                      onChange={handleVideoPick}
                      className="sr-only"
                      data-testid="trainer-video-upload"
                    />
                  </label>
                  {uploadedVideoUrl && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-[#A7F3D0]">
                        Ready for review (local preview only — never auto-uploaded): {uploadedFileName}
                      </p>
                      <video
                        src={uploadedVideoUrl}
                        controls
                        className="max-h-56 w-full rounded-xl border border-white/20 bg-black"
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Link
                    to={`/assess?sport=${activeDrill.sportId}&protocol=${activeDrill.protocolId}&goal=${activeDrill.goalReps}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#C6F36C] px-4 py-2 text-xs font-black text-[#09111F]"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Start Drill ({activeDrill.goalReps} reps)</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleSpeakCue}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Speak Cue</span>
                  </button>
                </div>
              )}
            </div>

            {/* Before vs After Panel */}
            <div className="space-y-3 rounded-2xl border border-[#34D399]/35 bg-[#0F2A25]/90 p-5 lg:col-span-6">
              <div className="flex items-center gap-2 text-[#6EE7B7]">
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
                <h3 className="text-sm font-extrabold">Before vs. After Performance</h3>
              </div>

              {!beforeAfter ? (
                <div className="space-y-2 rounded-xl border border-white/10 bg-black/25 p-4 text-xs text-[#CBD5E1]">
                  <p>
                    Complete at least <strong>2 real sessions</strong> of{' '}
                    <span className="capitalize">{selectedSport.replace('_', ' ')}</span> to unlock your real Before vs. After improvement card.
                  </p>
                  <p className="text-[11px] text-[#94A3B8]">
                    We never fabricate improvement percentages or sample deltas.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl border border-white/10 bg-black/25 p-3">
                      <p className="text-[10px] font-bold uppercase text-[#94A3B8]">Before (Baseline)</p>
                      <p className="mt-1 font-mono text-xl font-black text-white">{beforeAfter.before.validReps} reps</p>
                      <p className="text-[11px] text-[#CBD5E1]">Accuracy: {beforeAfter.before.accuracyPct}% · Mistakes: {beforeAfter.before.mistakes}</p>
                    </div>
                    <div className="rounded-xl border border-[#34D399]/45 bg-[#064E3B]/45 p-3">
                      <p className="text-[10px] font-bold uppercase text-[#6EE7B7]">After (Latest)</p>
                      <p className="mt-1 font-mono text-xl font-black text-[#C6F36C]">{beforeAfter.after.validReps} reps</p>
                      <p className="text-[11px] text-[#ECFDF5]">Accuracy: {beforeAfter.after.accuracyPct}% · Mistakes: {beforeAfter.after.mistakes}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px] font-black">
                    <span className="rounded-full bg-white/10 px-3 py-1 text-[#C6F36C]">
                      Reps: {beforeAfter.validRepsDelta >= 0 ? `+${beforeAfter.validRepsDelta}` : beforeAfter.validRepsDelta}
                    </span>
                    <span className="rounded-full bg-white/10 px-3 py-1 text-[#7DD3FC]">
                      Accuracy: {beforeAfter.accuracyDeltaPct >= 0 ? `+${beforeAfter.accuracyDeltaPct}%` : `${beforeAfter.accuracyDeltaPct}%`}
                    </span>
                    <span className="rounded-full bg-white/10 px-3 py-1 text-[#FDE68A]">
                      Mistakes: {beforeAfter.mistakesDelta <= 0 ? beforeAfter.mistakesDelta : `+${beforeAfter.mistakesDelta}`}
                    </span>
                  </div>
                </div>
              )}

              {/* Upload Video quick link for ANY exercise */}
              {!activeDrill.requiresVideoUpload && (
                <div className="pt-1 text-[11px] text-[#94A3B8]">
                  Need a coach to check micro-skills (seam position, grip, bat face)?{' '}
                  <button
                    type="button"
                    onClick={() => setSelectedSport('cricket_bowling')}
                    className="font-bold text-[#FDE68A] underline cursor-pointer"
                  >
                    Upload a review video
                  </button>
                  .
                </div>
              )}
            </div>
          </div>

          {/* Dedicated Cricket Batting & Bowling Drill Module (from feat/3d-viz-assets 988cedae) */}
          {(selectedSport === 'cricket_batting' || selectedSport === 'cricket_bowling') && (
            <div
              data-testid="cricket-drills-module"
              className="mt-4 space-y-3 rounded-2xl border border-[#F5C451]/35 bg-[#1B182E]/90 p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-[#FDE68A]">
                    Cricket Personal Coach — Batting &amp; Bowling Drills
                  </h3>
                  <p className="text-[11px] text-[#CBD5E1]">
                    Enter attempted &amp; clean hits to get instant scored coaching feedback (from <code className="text-[#C6F36C]">feat/3d-viz-assets</code>).
                  </p>
                </div>
                <div className="flex gap-1.5">
                  {(['all', 'batting', 'bowling'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCricketCategory(cat)}
                      className={cn(
                        'rounded-lg border px-2.5 py-1 text-[11px] font-bold capitalize cursor-pointer',
                        cricketCategory === cat
                          ? 'border-[#F5C451] bg-[#F5C451] text-[#2B1608]'
                          : 'border-white/15 bg-white/5 text-[#E2E8F0]'
                      )}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {CRICKET_DRILLS.filter((d) => cricketCategory === 'all' || d.category === cricketCategory).map((drill) => {
                  const counts = cricketAttempts[drill.id] ?? { completed: drill.targetReps, successful: 0 };
                  return (
                    <div key={drill.id} className="space-y-2 rounded-xl border border-white/15 bg-black/30 p-3.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-[#F5C451]/20 px-2 py-0.5 text-[10px] font-black uppercase text-[#FDE68A]">
                          {drill.category} · {drill.difficulty}
                        </span>
                        <span className="font-mono text-[10px] text-[#94A3B8]">
                          Target: {drill.targetReps} {drill.unit}
                        </span>
                      </div>
                      <p className="font-extrabold text-white">{drill.name}</p>
                      <p className="text-[11px] text-[#CBD5E1]">{drill.description}</p>
                      <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-[#A7F3D0]">
                        {drill.cues.map((cue) => (
                          <li key={cue}>{cue}</li>
                        ))}
                      </ul>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          type="number"
                          min={0}
                          value={counts.completed}
                          onChange={(e) =>
                            setCricketAttempts((prev) => ({
                              ...prev,
                              [drill.id]: { ...counts, completed: Number(e.target.value) },
                            }))
                          }
                          aria-label={`${drill.name} attempted`}
                          className="w-20 rounded-lg border border-white/20 bg-white/10 px-2 py-1 text-[11px] text-white"
                          placeholder="Total"
                        />
                        <input
                          type="number"
                          min={0}
                          value={counts.successful}
                          onChange={(e) =>
                            setCricketAttempts((prev) => ({
                              ...prev,
                              [drill.id]: { ...counts, successful: Number(e.target.value) },
                            }))
                          }
                          aria-label={`${drill.name} clean hits`}
                          className="w-20 rounded-lg border border-white/20 bg-white/10 px-2 py-1 text-[11px] text-white"
                          placeholder="Clean"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setCricketEval(
                              evaluateCricketDrill({
                                drillId: drill.id,
                                completed: counts.completed,
                                successful: counts.successful,
                              })
                            )
                          }
                          className="rounded-lg bg-[#C6F36C] px-3 py-1 text-[11px] font-black text-[#09111F] cursor-pointer"
                        >
                          Score Drill
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {cricketEval && (
                <div
                  data-testid="cricket-drill-eval-result"
                  className="rounded-xl border border-white/20 bg-black/40 p-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-white">{cricketEval.drillName}</span>
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase text-[#09111F]"
                      style={{ backgroundColor: cricketEval.statusColor }}
                    >
                      {cricketEval.status} · {cricketEval.accuracy}%
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#E2E8F0]">{cricketEval.coachTip}</p>
                  <p className="mt-0.5 text-[10px] text-[#94A3B8]">Next Goal: {cricketEval.nextGoal}</p>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Section 2: Custom Practice Course Builder */}
        <section className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={(e) => void handleSaveCourse(e)}
            className="space-y-4 rounded-3xl border border-[#38BDF8]/35 bg-[#0C1D30]/90 p-5 lg:col-span-6"
          >
            <h2 className="font-display-heading text-lg font-extrabold text-[#7DD3FC]">
              Create Custom Practice Course
            </h2>
            <input
              type="text"
              required
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              placeholder="Course name (e.g., Coach Kumar's Bowling Fitness Plan)"
              data-testid="course-title-input"
              className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={courseSport}
                onChange={(e) => setCourseSport(e.target.value)}
                className="rounded-xl border border-white/20 bg-[#0E1B33] px-3 py-2 text-xs text-white"
              >
                {COURSE_EXERCISES.map((ex) => <option key={ex.sportId} value={ex.sportId}>{ex.label}</option>)}
              </select>
              <select
                value={courseDifficulty}
                onChange={(e) => setCourseDifficulty(e.target.value as 'beginner' | 'advanced' | 'custom')}
                className="rounded-xl border border-white/20 bg-[#0E1B33] px-3 py-2 text-xs text-white"
              >
                <option value="beginner">Beginner</option>
                <option value="advanced">Advanced</option>
                <option value="custom">Custom</option>
              </select>
            </div>
            <textarea
              rows={2}
              value={coachNote}
              onChange={(e) => setCoachNote(e.target.value)}
              placeholder="Coach / friend instruction note"
              className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50"
            />

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#B9C8E4]">Course Drills</p>
                <button
                  type="button"
                  onClick={addDraftStep}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-[#C6F36C] cursor-pointer"
                >
                  <Plus className="h-3 w-3" /> Add Drill
                </button>
              </div>
              {draftSteps.map((st) => (
                <div key={st.id} className="grid grid-cols-12 gap-1.5 rounded-xl border border-white/10 bg-black/25 p-2 text-xs">
                  <select
                    value={st.sportId}
                    onChange={(e) => {
                      const ex = COURSE_EXERCISES.find((x) => x.sportId === e.target.value);
                      if (ex) {
                        updateDraftStep(st.id, {
                          sportId: ex.sportId,
                          protocolId: ex.protocolId,
                          label: ex.label,
                          needsVideoReview: ex.sportId === 'cricket_bowling',
                        });
                      }
                    }}
                    className="col-span-5 rounded-lg border border-white/15 bg-[#0E1B33] px-2 py-1.5 text-[11px] text-white"
                  >
                    {COURSE_EXERCISES.map((ex) => <option key={ex.sportId} value={ex.sportId}>{ex.label}</option>)}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={st.sets}
                    onChange={(e) => updateDraftStep(st.id, { sets: Math.max(1, Number(e.target.value)) })}
                    title="Sets"
                    className="col-span-2 rounded-lg border border-white/15 bg-white/10 px-2 py-1.5 text-[11px] text-white"
                  />
                  <input
                    type="number"
                    min={1}
                    value={st.goalReps}
                    onChange={(e) => updateDraftStep(st.id, { goalReps: Math.max(1, Number(e.target.value)) })}
                    title="Reps"
                    className="col-span-2 rounded-lg border border-white/15 bg-white/10 px-2 py-1.5 text-[11px] text-white"
                  />
                  <select
                    value={st.ruleMode}
                    onChange={(e) => updateDraftStep(st.id, { ruleMode: e.target.value as AssessmentRuleMode })}
                    className="col-span-2 rounded-lg border border-white/15 bg-[#0E1B33] px-1 py-1.5 text-[10px] text-white"
                  >
                    <option value="practice">Prac</option>
                    <option value="strict">Strict</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setDraftSteps((prev) => prev.filter((x) => x.id !== st.id))}
                    aria-label="Remove drill"
                    className="col-span-1 flex items-center justify-center text-[#FCA5A5] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <label className="flex items-center gap-2 text-xs text-[#CBD5E1]">
              <input type="checkbox" checked={isShared} onChange={(e) => setIsShared(e.target.checked)} />
              <span>Generate share code so friends/coaches can import this course</span>
            </label>

            <button
              type="submit"
              data-testid="course-save-btn"
              className="w-full rounded-xl bg-[#38BDF8] py-2.5 text-xs font-black text-[#082032] cursor-pointer hover:brightness-105"
            >
              Save Practice Course
            </button>
          </form>

          {/* Saved & Shared Courses */}
          <div className="space-y-4 lg:col-span-6">
            <form
              onSubmit={(e) => void handleImportCourse(e)}
              className="flex gap-2 rounded-2xl border border-white/15 bg-black/25 p-3"
            >
              <input
                type="text"
                value={importCode}
                onChange={(e) => setImportCode(e.target.value)}
                placeholder="Import by Share Code (e.g., TH-A1B2C3)"
                className="flex-1 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#C6F36C] px-4 py-2 text-xs font-black text-[#09111F] cursor-pointer"
              >
                Import
              </button>
            </form>

            <div className="space-y-3">
              {courses.length === 0 ? (
                <div className="rounded-2xl border border-white/15 bg-white/5 p-6 text-center text-xs text-[#B9C8E4]">
                  No custom courses saved yet. Build one from your coach or friend’s workout!
                </div>
              ) : (
                courses.map((course) => (
                  <div key={course.id} className="space-y-2.5 rounded-2xl border border-white/15 bg-[#16132C]/90 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-white">{course.title}</p>
                        <p className="text-[11px] text-[#B9C8E4]">
                          {course.steps.length} drill(s) · Code:{' '}
                          <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[#C6F36C]">
                            {course.shareCode}
                          </code>
                        </p>
                      </div>
                      <div className="flex gap-1.5">
                        <a
                          href={buildCourseShareWhatsAppUrl(course)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#22C55E] px-2.5 py-1 text-[10px] font-black text-[#052E16]"
                        >
                          <MessageCircle className="h-3 w-3" /> Share
                        </a>
                        <button
                          type="button"
                          onClick={() => void deleteCustomCourse(course.id).then(loadCourses)}
                          aria-label="Delete course"
                          className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-[#FCA5A5] cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    {course.coachNote && <p className="text-[11px] italic text-[#CBD5E1]">“{course.coachNote}”</p>}
                    <div className="space-y-1.5">
                      {course.steps.map((st, idx) => (
                        <div key={st.id} className="flex items-center justify-between gap-2 rounded-lg bg-black/25 px-3 py-1.5 text-[11px]">
                          <span>
                            {idx + 1}. <strong>{st.label}</strong> — {st.sets}×{st.goalReps} ({st.ruleMode})
                          </span>
                          {!st.needsVideoReview && (
                            <Link
                              to={`/assess?sport=${st.sportId}&protocol=${st.protocolId}&goal=${st.goalReps}&mode=${st.ruleMode}`}
                              className="inline-flex items-center gap-0.5 font-bold text-[#C6F36C]"
                            >
                              Start <ArrowRight className="h-3 w-3" />
                            </Link>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        <p className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#6EE7B7]" aria-hidden="true" />
          <span>Privacy-first: Uploaded videos remain local previews in your browser and are never auto-sent without your action.</span>
        </p>
      </div>
    </div>
  );
}
