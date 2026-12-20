import { useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  MessageSquarePlus,
  Scale,
  ShieldCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import {
  workspaceStore,
  type AppealRecord,
  type BatchChild,
  type CoachGroup,
} from '@/lib/workspaceStore';
import { KHELO_INDIA_TESTS, computeTestPercentile } from '@/lib/kheloIndiaBattery';
import { cn } from '@/lib/cn';

export default function CoachWorkspacePage() {
  const [tab, setTab] = useState<'queue' | 'groups' | 'appeals'>('queue');
  const [children, setChildren] = useState<BatchChild[]>(() => workspaceStore.getBatchChildren());
  const [activeIdx, setActiveIdx] = useState(0);
  const [newChildName, setNewChildName] = useState('');
  const [newChildGrade, setNewChildGrade] = useState('8A');
  const [quickTestId, setQuickTestId] = useState('partial_curl_up');
  const [quickScore, setQuickScore] = useState('20');
  const [queueMessage, setQueueMessage] = useState('');

  const [groups, setGroups] = useState<CoachGroup[]>(() => workspaceStore.getCoachGroups());
  const [newNote, setNewNote] = useState('');
  const [newDrill, setNewDrill] = useState('');

  const [appeals, setAppeals] = useState<AppealRecord[]>(() => workspaceStore.getAppeals());
  const [appealAthlete, setAppealAthlete] = useState('');
  const [appealTest, setAppealTest] = useState('Vertical Jump Power');
  const [appealReason, setAppealReason] = useState('LONG_OCCLUSION_GAP');
  const [appealExplanation, setAppealExplanation] = useState('');
  const [appealConsent, setAppealConsent] = useState(false);

  const activeChild = children[activeIdx] ?? children[0];

  const addChild = () => {
    if (!newChildName.trim()) return;
    const next: BatchChild[] = [
      ...children,
      {
        id: `stu-${Date.now()}`,
        name: newChildName.trim(),
        ageYears: 13,
        gender: 'female',
        grade: newChildGrade,
        district: 'Chennai',
        parentalConsent: false,
        attendance: 'present',
        completedCount: 0,
      },
    ];
    setChildren(next);
    workspaceStore.saveBatchChildren(next);
    setNewChildName('');
  };

  const toggleConsent = (id: string) => {
    const next = children.map((c) =>
      c.id === id
        ? {
            ...c,
            parentalConsent: !c.parentalConsent,
            consentedBy: !c.parentalConsent ? 'Parent / Guardian Verified' : undefined,
          }
        : c
    );
    setChildren(next);
    workspaceStore.saveBatchChildren(next);
  };

  const toggleAttendance = (id: string) => {
    const next = children.map((c) =>
      c.id === id
        ? { ...c, attendance: (c.attendance === 'present' ? 'absent' : 'present') as 'present' | 'absent' }
        : c
    );
    setChildren(next);
    workspaceStore.saveBatchChildren(next);
  };

  const saveScoreAndAdvance = () => {
    if (!activeChild) return;
    if (!activeChild.parentalConsent) {
      setQueueMessage(`Parental consent required for ${activeChild.name} before recording under DPDP Act 2023.`);
      return;
    }
    const spec = KHELO_INDIA_TESTS.find((t) => t.id === quickTestId) ?? KHELO_INDIA_TESTS[0];
    const val = Number(quickScore) || 0;
    const norm = computeTestPercentile(spec.id, val, activeChild.ageYears, activeChild.gender);
    workspaceStore.addBatteryResult({
      id: `q-${Date.now()}`,
      athleteId: activeChild.id,
      athleteName: activeChild.name,
      district: activeChild.district,
      testId: spec.id,
      value: val,
      unit: spec.unit,
      ageYears: activeChild.ageYears,
      gender: activeChild.gender,
      verifiedReference: true,
      conditionsNote: `Batch queue (${activeChild.grade})`,
      percentile: norm.percentile,
      band: norm.band,
      isPara: spec.isPara,
      createdAt: new Date().toISOString(),
    });
    const next = children.map((c, idx) =>
      idx === activeIdx ? { ...c, completedCount: c.completedCount + 1 } : c
    );
    setChildren(next);
    workspaceStore.saveBatchChildren(next);
    setQueueMessage(
      `Saved ${spec.title} (${val} ${spec.unit}, ${norm.percentile}th pct) for ${activeChild.name}. Moved to next child.`
    );
    setActiveIdx((prev) => (prev + 1) % next.length);
  };

  const addGroupNote = (groupId: string) => {
    if (!newNote.trim()) return;
    const next = groups.map((g) =>
      g.id === groupId
        ? {
            ...g,
            notes: [
              { id: `n-${Date.now()}`, text: newNote.trim(), createdAt: new Date().toISOString() },
              ...g.notes,
            ],
          }
        : g
    );
    setGroups(next);
    workspaceStore.saveCoachGroups(next);
    setNewNote('');
  };

  const addGroupDrill = (groupId: string) => {
    if (!newDrill.trim()) return;
    const next = groups.map((g) =>
      g.id === groupId ? { ...g, assignedDrills: [...g.assignedDrills, newDrill.trim()] } : g
    );
    setGroups(next);
    workspaceStore.saveCoachGroups(next);
    setNewDrill('');
  };

  const submitAppeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!appealAthlete.trim() || !appealExplanation.trim()) return;
    const next: AppealRecord[] = [
      {
        id: `app-${Date.now()}`,
        athleteName: appealAthlete.trim(),
        testTitle: appealTest,
        reasonFlag: appealReason,
        explanation: appealExplanation.trim(),
        recordingConsented: appealConsent,
        status: 'pending',
        createdAt: new Date().toISOString(),
      },
      ...appeals,
    ];
    setAppeals(next);
    workspaceStore.saveAppeals(next);
    setAppealAthlete('');
    setAppealExplanation('');
    setAppealConsent(false);
  };

  const decideAppeal = (id: string, status: 'approved' | 'rejected') => {
    const next = appeals.map((a) =>
      a.id === id
        ? {
            ...a,
            status,
            reviewerNote:
              status === 'approved'
                ? 'Human reviewer accepted result after manual review.'
                : 'Re-test requested under clearer lighting/framing.',
          }
        : a
    );
    setAppeals(next);
    workspaceStore.saveAppeals(next);
  };

  return (
    <div
      data-testid="coach-workspace-page"
      className="min-h-full bg-gradient-to-br from-[#10253A] via-[#172846] to-[#12332F] px-4 py-8 text-white sm:px-6 sm:py-10"
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col justify-between gap-4 rounded-3xl border border-white/20 bg-white/10 p-6 backdrop-blur-xl md:flex-row md:items-end">
          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#7DD3FC]/40 bg-[#0284C7]/25 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#BAE6FD]">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Coach &amp; School Batch Workspace</span>
            </p>
            <h1 className="font-display-heading text-2xl font-extrabold sm:text-3xl">
              Queue Mode, Groups, Attendance &amp; Appeals
            </h1>
            <p className="text-sm text-[#CBE0F7]">
              Test school batches of 30–60 children sequentially, track per-child DPDP parental consent, assign drills, and review disputed results.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'queue', label: `Batch Queue (${children.length})` },
                { id: 'groups', label: `Groups & Drills (${groups.length})` },
                { id: 'appeals', label: `Appeals (${appeals.filter((a) => a.status === 'pending').length} open)` },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  'rounded-xl px-4 py-2 text-xs font-extrabold cursor-pointer',
                  tab === item.id
                    ? 'bg-[#C6F36C] text-[#09111F]'
                    : 'border border-white/25 bg-white/10 text-white hover:bg-white/20'
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </header>

        {tab === 'queue' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="space-y-4 rounded-3xl border border-white/20 bg-white/10 p-6 backdrop-blur-xl lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display-heading text-lg font-extrabold">
                  Multi-Athlete Session Queue
                </h2>
                <div className="flex gap-2">
                  <input
                    value={newChildName}
                    onChange={(e) => setNewChildName(e.target.value)}
                    placeholder="Add child name"
                    className="rounded-xl border border-white/20 bg-black/30 px-3 py-1.5 text-xs text-white"
                  />
                  <input
                    value={newChildGrade}
                    onChange={(e) => setNewChildGrade(e.target.value)}
                    placeholder="Class"
                    className="w-16 rounded-xl border border-white/20 bg-black/30 px-2.5 py-1.5 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={addChild}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#38BDF8] px-3 py-1.5 text-xs font-extrabold text-[#082032] cursor-pointer"
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              <ul className="space-y-2.5">
                {children.map((c, idx) => (
                  <li
                    key={c.id}
                    className={cn(
                      'flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3.5 text-xs transition-all',
                      idx === activeIdx
                        ? 'border-[#C6F36C] bg-[#C6F36C]/15'
                        : 'border-white/15 bg-black/25'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveIdx(idx)}
                      className="text-left cursor-pointer"
                    >
                      <p className="font-bold text-white">
                        #{idx + 1} · {c.name}{' '}
                        <span className="font-normal text-[#B9C8E4]">
                          ({c.grade} · {c.ageYears}y · {c.completedCount} tests)
                        </span>
                      </p>
                    </button>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleAttendance(c.id)}
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-[10px] font-bold cursor-pointer',
                          c.attendance === 'present'
                            ? 'bg-[#059669]/35 text-[#A7F3D0]'
                            : 'bg-[#DC2626]/35 text-[#FECACA]'
                        )}
                      >
                        {c.attendance}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleConsent(c.id)}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold cursor-pointer',
                          c.parentalConsent
                            ? 'bg-[#38BDF8]/30 text-[#BAE6FD]'
                            : 'bg-[#F59E0B]/30 text-[#FEF08A]'
                        )}
                      >
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        <span>{c.parentalConsent ? 'Consent OK' : 'Needs Consent'}</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="space-y-4 rounded-3xl border border-[#C6F36C]/45 bg-black/30 p-6 lg:col-span-5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#C6F36C]">
                Up Next in Queue
              </p>
              {activeChild && (
                <>
                  <h3 className="font-display-heading text-2xl font-extrabold">{activeChild.name}</h3>
                  <p className="text-xs text-[#C4D6EB]">
                    {activeChild.grade} · {activeChild.district} · Age {activeChild.ageYears} ·{' '}
                    {activeChild.parentalConsent ? 'Parental consent recorded' : 'Parental consent missing (required under DPDP)'}
                  </p>
                  <select
                    value={quickTestId}
                    onChange={(e) => setQuickTestId(e.target.value)}
                    className="w-full rounded-xl border border-white/20 bg-[#102036] px-3 py-2 text-sm text-white"
                  >
                    {KHELO_INDIA_TESTS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} ({t.unit})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.1"
                    value={quickScore}
                    onChange={(e) => setQuickScore(e.target.value)}
                    className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 font-mono text-lg text-white"
                  />
                  <button
                    type="button"
                    onClick={saveScoreAndAdvance}
                    data-testid="queue-save-next-btn"
                    className="w-full rounded-xl bg-[#C6F36C] px-4 py-3 text-sm font-extrabold text-[#09111F] cursor-pointer"
                  >
                    Save Score &amp; Next Child →
                  </button>
                  {queueMessage && (
                    <p className="rounded-xl border border-white/15 bg-white/10 p-3 text-xs text-[#FEF3C7]">
                      {queueMessage}
                    </p>
                  )}
                </>
              )}
            </section>
          </div>
        )}

        {tab === 'groups' && (
          <div className="space-y-4">
            {groups.map((grp) => (
              <div
                key={grp.id}
                className="space-y-4 rounded-3xl border border-white/20 bg-white/10 p-6 backdrop-blur-xl"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display-heading text-xl font-extrabold">{grp.name}</h2>
                    <p className="text-xs text-[#B9C8E4]">{grp.district}</p>
                  </div>
                  <ClipboardList className="h-5 w-5 text-[#C6F36C]" aria-hidden="true" />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase text-[#7DD3FC]">Assigned Drills</h3>
                    <ul className="space-y-1.5 text-xs">
                      {grp.assignedDrills.map((d, i) => (
                        <li key={i} className="rounded-lg bg-black/25 px-3 py-2">
                          • {d}
                        </li>
                      ))}
                    </ul>
                    <div className="flex gap-2">
                      <input
                        value={newDrill}
                        onChange={(e) => setNewDrill(e.target.value)}
                        placeholder="Add drill…"
                        className="flex-1 rounded-lg border border-white/20 bg-black/30 px-3 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => addGroupDrill(grp.id)}
                        className="rounded-lg bg-[#38BDF8] px-3 py-1.5 text-xs font-extrabold text-[#082032] cursor-pointer"
                      >
                        Assign
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase text-[#FDE047]">Coach Notes</h3>
                    <ul className="space-y-1.5 text-xs">
                      {grp.notes.map((n) => (
                        <li key={n.id} className="rounded-lg bg-black/25 px-3 py-2">
                          {n.text}
                        </li>
                      ))}
                    </ul>
                    <div className="flex gap-2">
                      <input
                        value={newNote}
                        onChange={(e) => setNewNote(e.target.value)}
                        placeholder="Add written note…"
                        className="flex-1 rounded-lg border border-white/20 bg-black/30 px-3 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => addGroupNote(grp.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#F5C451] px-3 py-1.5 text-xs font-extrabold text-[#09111F] cursor-pointer"
                      >
                        <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'appeals' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <form
              onSubmit={submitAppeal}
              className="space-y-3 rounded-3xl border border-white/20 bg-white/10 p-6 backdrop-blur-xl lg:col-span-5"
            >
              <h2 className="font-display-heading flex items-center gap-2 text-lg font-extrabold">
                <Scale className="h-5 w-5 text-[#FDE047]" aria-hidden="true" />
                <span>Submit Result Appeal</span>
              </h2>
              <input
                value={appealAthlete}
                onChange={(e) => setAppealAthlete(e.target.value)}
                placeholder="Athlete name"
                required
                className="w-full rounded-xl border border-white/20 bg-black/30 px-3 py-2 text-xs text-white"
              />
              <input
                value={appealTest}
                onChange={(e) => setAppealTest(e.target.value)}
                placeholder="Test name"
                className="w-full rounded-xl border border-white/20 bg-black/30 px-3 py-2 text-xs text-white"
              />
              <select
                value={appealReason}
                onChange={(e) => setAppealReason(e.target.value)}
                className="w-full rounded-xl border border-white/20 bg-[#102036] px-3 py-2 text-xs text-white"
              >
                <option value="LONG_OCCLUSION_GAP">LONG_OCCLUSION_GAP</option>
                <option value="MULTIPLE_PEOPLE_DETECTED">MULTIPLE_PEOPLE_DETECTED</option>
                <option value="TIMESTAMP_ANOMALY">TIMESTAMP_ANOMALY</option>
                <option value="CALIBRATION_REQUIRED">CALIBRATION_REQUIRED</option>
              </select>
              <textarea
                value={appealExplanation}
                onChange={(e) => setAppealExplanation(e.target.value)}
                placeholder="Explain why this flagged test should be reviewed…"
                required
                rows={3}
                className="w-full rounded-xl border border-white/20 bg-black/30 px-3 py-2 text-xs text-white"
              />
              <label className="flex items-start gap-2 text-[11px] text-[#CBE0F7]">
                <input
                  type="checkbox"
                  checked={appealConsent}
                  onChange={(e) => setAppealConsent(e.target.checked)}
                />
                <span>Attach recording metadata for human review (parental consent confirmed).</span>
              </label>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#F5C451] px-4 py-2.5 text-sm font-extrabold text-[#09111F] cursor-pointer"
              >
                Route Appeal to Human Reviewer
              </button>
            </form>

            <section className="space-y-3 rounded-3xl border border-white/20 bg-white/10 p-6 backdrop-blur-xl lg:col-span-7">
              <h2 className="font-display-heading text-lg font-extrabold">Human Review Queue</h2>
              {appeals.map((a) => (
                <div
                  key={a.id}
                  className="space-y-2 rounded-2xl border border-white/15 bg-black/25 p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-sm text-white">
                      {a.athleteName} · {a.testTitle}
                    </strong>
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase',
                        a.status === 'approved'
                          ? 'bg-[#059669]/35 text-[#A7F3D0]'
                          : a.status === 'rejected'
                            ? 'bg-[#DC2626]/35 text-[#FECACA]'
                            : 'bg-[#F59E0B]/30 text-[#FEF08A]'
                      )}
                    >
                      {a.status}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-[#7DD3FC]">Flag: {a.reasonFlag}</p>
                  <p className="text-[#D4E2F4]">{a.explanation}</p>
                  <p className="text-[10px] text-[#9FB3D4]">
                    Recording consented: {a.recordingConsented ? 'Yes' : 'No (scores only)'}
                  </p>
                  {a.status === 'pending' && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => decideAppeal(a.id, 'approved')}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#059669] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => decideAppeal(a.id, 'rejected')}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#DC2626] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reject / Re-test</span>
                      </button>
                    </div>
                  )}
                  {a.reviewerNote && <p className="italic text-[#C6F36C]">{a.reviewerNote}</p>}
                </div>
              ))}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
