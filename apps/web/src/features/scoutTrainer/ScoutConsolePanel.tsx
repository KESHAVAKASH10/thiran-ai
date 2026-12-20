import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  Megaphone,
  MessageCircle,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import type { AthleteProfile } from '@thiran/contracts';
import { TAMIL_NADU_DISTRICTS } from '@/data/sportPracticePlans';
import {
  buildTrialInviteWhatsAppUrl,
  createOpportunity,
  listApplications,
  listOpportunities,
  listTrialInvitations,
  sendTrialInvitation,
  updateApplicationStatus,
  type ApplicationStatus,
  type OpportunityApplication,
  type TrialInvitation,
  type TrialOpportunity,
  type VerifiedTier,
} from './scoutService';
import { cn } from '@/lib/cn';

const SPORTS_OPTIONS = [
  { id: 'squat', label: 'Squat' },
  { id: 'pushup', label: 'Push-Up' },
  { id: 'pullup', label: 'Pull-Up' },
  { id: 'vertical_jump', label: 'Vertical Jump' },
  { id: 'sprint', label: 'Sprint' },
  { id: 'cricket', label: 'Cricket' },
  { id: 'football', label: 'Football' },
  { id: 'kabaddi', label: 'Kabaddi' },
  { id: 'badminton', label: 'Badminton' },
];

type TabId = 'opportunities' | 'applicants' | 'outreach';

export function ScoutConsolePanel({ realAthletes }: { realAthletes: AthleteProfile[] }) {
  const [tab, setTab] = useState<TabId>('opportunities');
  const [opportunities, setOpportunities] = useState<TrialOpportunity[]>([]);
  const [applications, setApplications] = useState<OpportunityApplication[]>([]);
  const [invitations, setInvitations] = useState<TrialInvitation[]>([]);
  const [schemaPending, setSchemaPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Create opportunity form
  const [oppTitle, setOppTitle] = useState('');
  const [oppSport, setOppSport] = useState('cricket');
  const [oppDistrict, setOppDistrict] = useState('Chennai');
  const [oppVenue, setOppVenue] = useState('');
  const [oppDest, setOppDest] = useState('');
  const [oppDate, setOppDate] = useState('');
  const [oppSkill, setOppSkill] = useState('');
  const [oppDesc, setOppDesc] = useState('');
  const [oppMinReps, setOppMinReps] = useState(0);

  // Applicant filters
  const [selectedOppId, setSelectedOppId] = useState<string>('all');
  const [tierFilter, setTierFilter] = useState<VerifiedTier | 'all'>('all');

  // Outreach form
  const [invTargetAthleteId, setInvTargetAthleteId] = useState<string>('district');
  const [invDistrict, setInvDistrict] = useState('Chennai');
  const [invSport, setInvSport] = useState('cricket');
  const [invTitle, setInvTitle] = useState('');
  const [invVenue, setInvVenue] = useState('');
  const [invDest, setInvDest] = useState('');
  const [invDate, setInvDate] = useState('');
  const [invMessage, setInvMessage] = useState('');
  const [lastWhatsappUrl, setLastWhatsappUrl] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [oppRes, appRes, invRes] = await Promise.all([
        listOpportunities(),
        listApplications(),
        listTrialInvitations(),
      ]);
      setOpportunities(oppRes.items);
      setApplications(appRes.items);
      setInvitations(invRes.items);
      setSchemaPending(oppRes.schemaPending || appRes.schemaPending || invRes.schemaPending);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const rankedApplicants = useMemo(() => {
    return applications
      .filter((a) => (selectedOppId === 'all' ? true : a.opportunityId === selectedOppId))
      .filter((a) => (tierFilter === 'all' ? true : a.verifiedTier === tierFilter))
      .sort((a, b) => {
        if (b.credibilityScore !== a.credibilityScore) return b.credibilityScore - a.credibilityScore;
        if (b.strictReps !== a.strictReps) return b.strictReps - a.strictReps;
        return b.formRatio - a.formRatio;
      });
  }, [applications, selectedOppId, tierFilter]);

  const handleCreateOpportunity = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await createOpportunity({
      title: oppTitle,
      sportId: oppSport,
      district: oppDistrict,
      venue: oppVenue,
      destination: oppDest,
      trialDate: oppDate ? new Date(oppDate).toISOString() : null,
      skillFocus: oppSkill,
      description: oppDesc,
      minStrictReps: oppMinReps,
    });
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error || 'Could not post trial.' });
      return;
    }
    setFeedback({ kind: 'ok', text: `Posted live trial "${oppTitle}". Athletes can now apply!` });
    setOppTitle('');
    setOppVenue('');
    setOppDest('');
    setOppSkill('');
    setOppDesc('');
    setOppDate('');
    setOppMinReps(0);
    await loadAll();
  };

  const [updatingAppId, setUpdatingAppId] = useState<string | null>(null);

  const handleApplicationAction = async (id: string, status: ApplicationStatus) => {
    setFeedback(null);
    setUpdatingAppId(id);
    try {
      const res = await updateApplicationStatus(id, status);
      if (!res.ok) {
        setFeedback({ kind: 'err', text: res.error || 'Could not update application status.' });
        return;
      }
      const nextStatus = res.status ?? status;
      setApplications((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status: nextStatus } : a))
      );
      setFeedback({
        kind: 'ok',
        text:
          nextStatus === 'declined'
            ? 'Application declined and saved.'
            : `Application marked as ${nextStatus}.`,
      });
    } finally {
      setUpdatingAppId(null);
    }
  };

  const handleSendInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const isDirect = invTargetAthleteId !== 'district';
    const res = await sendTrialInvitation({
      athleteId: isDirect ? invTargetAthleteId : null,
      targetDistrict: invDistrict,
      sportId: invSport,
      title: invTitle,
      message: invMessage,
      venue: invVenue,
      destination: invDest,
      trialDate: invDate ? new Date(invDate).toISOString() : null,
    });
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error || 'Could not send trial request.' });
      return;
    }
    const waUrl = buildTrialInviteWhatsAppUrl({
      title: invTitle,
      sportLabel: SPORTS_OPTIONS.find((s) => s.id === invSport)?.label ?? invSport,
      district: invDistrict,
      venue: invVenue,
      destination: invDest,
      trialDate: invDate ? new Date(invDate).toISOString() : null,
      message: invMessage,
    });
    setLastWhatsappUrl(waUrl);
    setFeedback({
      kind: 'ok',
      text: 'Trial request delivered to in-app inbox! Use the WhatsApp button below for one-tap sharing.',
    });
    setInvTitle('');
    setInvVenue('');
    setInvDest('');
    setInvMessage('');
    setInvDate('');
    await loadAll();
  };

  return (
    <section
      data-testid="scout-console-panel"
      aria-labelledby="scout-console-heading"
      className="space-y-5 rounded-3xl border border-[#C6F36C]/45 bg-gradient-to-br from-[#0F241F]/95 via-[#0E1B33]/95 to-[#1F1536]/95 p-5 text-white shadow-2xl backdrop-blur-xl sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#C6F36C]/50 bg-[#C6F36C]/15 text-[#C6F36C]">
            <Trophy className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 id="scout-console-heading" className="font-display-heading text-lg font-extrabold text-white">
              Admin / Scout Console — Real Data Only
            </h2>
            <p className="text-xs text-[#B9C8E4]">
              Post open trials, rank applicants by credibility &amp; card score, and send in-app + WhatsApp trial requests. Zero sample data mixed in.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/20 cursor-pointer"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {schemaPending && (
        <div className="rounded-2xl border border-[#F5C451]/50 bg-[#473308]/50 p-4 text-xs text-[#FEF08A]">
          <strong>Database migration required:</strong> Run{' '}
          <code className="rounded bg-black/30 px-1.5 py-0.5">
            supabase/migrations/20261220_0002_scout_trainer_courses.sql
          </code>{' '}
          in your Supabase SQL Editor to enable live Trials, Applications, and Outreach tables.
        </div>
      )}

      {feedback && (
        <div
          role={feedback.kind === 'err' ? 'alert' : 'status'}
          className={cn(
            'rounded-xl border px-3.5 py-2.5 text-xs font-bold',
            feedback.kind === 'ok'
              ? 'border-[#34D399]/50 bg-[#064E3B]/60 text-[#A7F3D0]'
              : 'border-[#FCA5A5]/50 bg-[#7F1D1D]/60 text-[#FECACA]'
          )}
        >
          {feedback.text}
        </div>
      )}

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'opportunities', label: `Trials (${opportunities.length})`, icon: PlusCircle },
            { id: 'applicants', label: `Ranked Applicants (${applications.length})`, icon: Users },
            { id: 'outreach', label: `Send Trial Request (${invitations.length})`, icon: Megaphone },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            data-testid={`scout-tab-${id}`}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-extrabold transition-colors cursor-pointer',
              tab === id
                ? 'border-[#C6F36C] bg-[#C6F36C] text-[#09111F]'
                : 'border-white/15 bg-white/5 text-[#D2E1F9] hover:bg-white/15'
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: POST & LIST TRIAL OPPORTUNITIES */}
      {tab === 'opportunities' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={(e) => void handleCreateOpportunity(e)}
            className="space-y-3 rounded-2xl border border-white/15 bg-black/25 p-4 lg:col-span-5"
          >
            <h3 className="text-sm font-extrabold text-[#C6F36C]">Post Open Trial Opportunity</h3>
            <input
              type="text"
              required
              value={oppTitle}
              onChange={(e) => setOppTitle(e.target.value)}
              placeholder="Trial title (e.g., U-19 Fast Bowling Trial)"
              className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={oppSport}
                onChange={(e) => setOppSport(e.target.value)}
                className="rounded-xl border border-white/20 bg-[#0E1B33] px-3 py-2 text-xs text-white"
              >
                {SPORTS_OPTIONS.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
              <input
                list="scout-tn-districts"
                required
                value={oppDistrict}
                onChange={(e) => setOppDistrict(e.target.value)}
                placeholder="District"
                className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50"
              />
              <datalist id="scout-tn-districts">
                {TAMIL_NADU_DISTRICTS.map((d) => <option key={d} value={d} />)}
              </datalist>
            </div>
            <input
              type="text"
              required
              value={oppVenue}
              onChange={(e) => setOppVenue(e.target.value)}
              placeholder="Venue / Ground (e.g., Nehru Stadium, Gate 2)"
              className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50"
            />
            <input
              type="text"
              value={oppDest}
              onChange={(e) => setOppDest(e.target.value)}
              placeholder="Destination / landmark or Google Maps link"
              className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="datetime-local"
                value={oppDate}
                onChange={(e) => setOppDate(e.target.value)}
                className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                min={0}
                value={oppMinReps}
                onChange={(e) => setOppMinReps(Number(e.target.value))}
                placeholder="Suggested strict reps"
                className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white"
              />
            </div>
            <input
              type="text"
              value={oppSkill}
              onChange={(e) => setOppSkill(e.target.value)}
              placeholder="Focus (e.g., Batsmen, Seam Bowlers, Sprinters)"
              className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50"
            />
            <textarea
              rows={2}
              value={oppDesc}
              onChange={(e) => setOppDesc(e.target.value)}
              placeholder="Brief instructions (Anyone can apply; best athletes ranked first)"
              className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-[#C6F36C] py-2.5 text-xs font-black text-[#09111F] cursor-pointer hover:brightness-105"
            >
              Publish Trial Opportunity
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            <h3 className="text-sm font-extrabold text-white">Live Posted Trials</h3>
            {opportunities.length === 0 ? (
              <p className="rounded-2xl border border-white/10 bg-black/20 p-6 text-center text-xs text-[#9FB3D4]">
                No trials posted yet. Create your first open trial on the left.
              </p>
            ) : (
              opportunities.map((opp) => {
                const count = applications.filter((a) => a.opportunityId === opp.id).length;
                const waUrl = buildTrialInviteWhatsAppUrl({
                  title: opp.title,
                  sportLabel: opp.sportId,
                  district: opp.district,
                  venue: opp.venue,
                  destination: opp.destination,
                  trialDate: opp.trialDate,
                  message: opp.description || 'Open trial on Thiran AI. Apply in the Opportunities tab!',
                });
                return (
                  <div key={opp.id} className="rounded-2xl border border-white/15 bg-white/5 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-white">{opp.title}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#B9C8E4]">
                          <span className="uppercase text-[#C6F36C] font-bold">{opp.sportId}</span>
                          <span className="inline-flex items-center gap-0.5"><MapPin className="h-3 w-3" /> {opp.district} · {opp.venue}</span>
                        </p>
                        {opp.destination && (
                          <p className="mt-0.5 text-[11px] text-[#94A3B8]">Destination: {opp.destination}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOppId(opp.id);
                            setTab('applicants');
                          }}
                          className="rounded-lg bg-[#38BDF8]/20 px-2.5 py-1 text-[11px] font-bold text-[#7DD3FC] cursor-pointer"
                        >
                          {count} Applicant(s)
                        </button>
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#22C55E] px-2.5 py-1 text-[11px] font-black text-[#052E16]"
                        >
                          <MessageCircle className="h-3 w-3" /> WhatsApp
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: RANKED APPLICANTS */}
      {tab === 'applicants' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedOppId}
              onChange={(e) => setSelectedOppId(e.target.value)}
              className="rounded-xl border border-white/20 bg-[#0E1B33] px-3 py-2 text-xs text-white"
            >
              <option value="all">All Trials</option>
              {opportunities.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
            </select>
            {(['all', 'verified', 'developing', 'new'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={cn(
                  'rounded-xl border px-3 py-1.5 text-xs font-bold capitalize cursor-pointer',
                  tierFilter === tier
                    ? 'border-[#38BDF8] bg-[#38BDF8] text-[#082032]'
                    : 'border-white/15 bg-white/5 text-[#D2E1F9]'
                )}
              >
                {tier === 'all' ? 'All Tiers' : tier}
              </button>
            ))}
          </div>

          {rankedApplicants.length === 0 ? (
            <p className="rounded-2xl border border-white/10 bg-black/20 p-6 text-center text-xs text-[#9FB3D4]">
              No real applications match this filter yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {rankedApplicants.map((app, idx) => (
                <div
                  key={app.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/5 p-3.5"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-black text-[#C6F36C]">#{idx + 1}</span>
                      <span className="text-sm font-extrabold text-white">{app.athleteName}</span>
                      <span className="text-xs text-[#B9C8E4]">· {app.district}</span>
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[10px] font-black uppercase',
                          app.verifiedTier === 'verified'
                            ? 'bg-[#22C55E]/25 text-[#86EFAC]'
                            : app.verifiedTier === 'developing'
                              ? 'bg-[#F59E0B]/25 text-[#FDE68A]'
                              : 'bg-white/15 text-[#CBD5E1]'
                        )}
                      >
                        {app.verifiedTier}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#B9C8E4]">
                      Credibility: <strong className="text-white">{app.credibilityScore}/100</strong> · Card:{' '}
                      <strong className="text-white">{app.cardOverall ?? '—'}</strong> · Strict Reps:{' '}
                      <strong className="text-white">{app.strictReps}</strong> · Form:{' '}
                      <strong className="text-white">{app.formRatio}%</strong>
                    </p>
                    {app.note && <p className="text-[11px] italic text-[#CBD5E1]">“{app.note}”</p>}
                    <p className="flex items-center gap-1 text-[10px] text-[#6EE7B7]">
                      <ShieldCheck className="h-3 w-3" />
                      {app.guardianConsent
                        ? app.contactNote
                          ? `Consent verified · Contact: ${app.contactNote}`
                          : 'Consent verified · District & scores shared only'
                        : 'Privacy protected'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['shortlisted', 'invited', 'declined'] as const).map((st) => {
                      const isActive = app.status === st;
                      const isDecline = st === 'declined';
                      return (
                        <button
                          key={st}
                          type="button"
                          disabled={updatingAppId === app.id}
                          onClick={() => void handleApplicationAction(app.id, st)}
                          data-testid={`app-action-${st}-${app.id}`}
                          className={cn(
                            'rounded-lg border px-2.5 py-1 text-[11px] font-bold capitalize cursor-pointer disabled:opacity-50',
                            isActive && isDecline
                              ? 'border-[#EF4444] bg-[#EF4444] text-white'
                              : isActive
                                ? 'border-[#C6F36C] bg-[#C6F36C] text-[#09111F]'
                                : isDecline
                                  ? 'border-[#FCA5A5]/45 bg-[#7F1D1D]/45 text-[#FECACA] hover:bg-[#DC2626] hover:text-white'
                                  : 'border-white/20 bg-white/10 text-white hover:bg-white/20'
                          )}
                        >
                          {isActive && isDecline ? 'Declined' : st === 'declined' ? 'Decline' : st}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: OUTREACH — IN-APP INBOX + ONE-TAP WHATSAPP */}
      {tab === 'outreach' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={(e) => void handleSendInvitation(e)}
            className="space-y-3 rounded-2xl border border-white/15 bg-black/25 p-4 lg:col-span-5"
          >
            <h3 className="text-sm font-extrabold text-[#38BDF8]">Send Trial Request to Players</h3>
            <select
              value={invTargetAthleteId}
              onChange={(e) => setInvTargetAthleteId(e.target.value)}
              className="w-full rounded-xl border border-white/20 bg-[#0E1B33] px-3 py-2 text-xs text-white"
            >
              <option value="district">Broadcast to District Inbox</option>
              {realAthletes.map((a) => (
                <option key={a.id} value={a.id}>
                  Direct: {a.name} ({a.district})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={invSport}
                onChange={(e) => setInvSport(e.target.value)}
                className="rounded-xl border border-white/20 bg-[#0E1B33] px-3 py-2 text-xs text-white"
              >
                {SPORTS_OPTIONS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              <input
                list="scout-tn-districts"
                value={invDistrict}
                onChange={(e) => setInvDistrict(e.target.value)}
                placeholder="District"
                className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50"
              />
            </div>
            <input
              type="text"
              required
              value={invTitle}
              onChange={(e) => setInvTitle(e.target.value)}
              placeholder="Title (e.g., Batsmen Selection Camp)"
              className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50"
            />
            <input
              type="text"
              required
              value={invVenue}
              onChange={(e) => setInvVenue(e.target.value)}
              placeholder="Venue (X Place)"
              className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50"
            />
            <input
              type="text"
              value={invDest}
              onChange={(e) => setInvDest(e.target.value)}
              placeholder="Destination / landmark / route (Y Destination)"
              className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50"
            />
            <input
              type="datetime-local"
              value={invDate}
              onChange={(e) => setInvDate(e.target.value)}
              className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white"
            />
            <textarea
              rows={2}
              required
              value={invMessage}
              onChange={(e) => setInvMessage(e.target.value)}
              placeholder="Message (e.g., We need trained batsmen for Sunday trials at 7 AM.)"
              className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-[#38BDF8] py-2.5 text-xs font-black text-[#082032] cursor-pointer hover:brightness-105"
            >
              Send to In-App Inbox
            </button>
            {lastWhatsappUrl && (
              <a
                href={lastWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#22C55E] py-2 text-xs font-black text-[#052E16]"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Share via WhatsApp (One-Tap)</span>
              </a>
            )}
          </form>

          <div className="space-y-3 lg:col-span-7">
            <h3 className="text-sm font-extrabold text-white">Sent Trial Requests</h3>
            {invitations.length === 0 ? (
              <p className="rounded-2xl border border-white/10 bg-black/20 p-6 text-center text-xs text-[#9FB3D4]">
                No trial invitations sent yet.
              </p>
            ) : (
              invitations.map((inv) => {
                const waUrl = buildTrialInviteWhatsAppUrl({
                  title: inv.title,
                  sportLabel: inv.sportId,
                  district: inv.targetDistrict,
                  venue: inv.venue,
                  destination: inv.destination,
                  trialDate: inv.trialDate,
                  message: inv.message,
                });
                return (
                  <div key={inv.id} className="rounded-2xl border border-white/15 bg-white/5 p-3.5 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-extrabold text-white">{inv.title}</p>
                        <p className="text-[11px] text-[#B9C8E4]">
                          {inv.targetDistrict} · {inv.venue}
                          {inv.destination ? ` → ${inv.destination}` : ''}
                        </p>
                        <p className="mt-1 text-[11px] text-[#CBD5E1]">{inv.message}</p>
                        {inv.status === 'accepted' && inv.contactNote && (
                          <p className="mt-1 flex items-center gap-1 text-[11px] text-[#6EE7B7]">
                            <CheckCircle2 className="h-3 w-3" /> Accepted · Contact: {inv.contactNote}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-[#FDE68A]">
                          {inv.status}
                        </span>
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#22C55E] px-2.5 py-1 text-[10px] font-black text-[#052E16]"
                        >
                          <MessageCircle className="h-3 w-3" /> WA
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </section>
  );
}
