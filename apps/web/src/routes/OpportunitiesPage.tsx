import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Inbox,
  MapPin,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { useAppContext } from '@/context/AppContext';
import {
  applyToOpportunity,
  buildTrialInviteWhatsAppUrl,
  computeCredibilityProfile,
  listApplications,
  listOpportunities,
  listTrialInvitations,
  respondToTrialInvitation,
  type OpportunityApplication,
  type TrialInvitation,
  type TrialOpportunity,
} from '@/features/scoutTrainer/scoutService';
import { cn } from '@/lib/cn';

type Tab = 'open' | 'inbox' | 'applications';

export default function OpportunitiesPage() {
  const { currentProfile, dbResults } = useAppContext();
  const [tab, setTab] = useState<Tab>('open');
  const [opportunities, setOpportunities] = useState<TrialOpportunity[]>([]);
  const [applications, setApplications] = useState<OpportunityApplication[]>([]);
  const [invitations, setInvitations] = useState<TrialInvitation[]>([]);
  const [schemaPending, setSchemaPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Apply modal/inline state
  const [applyingOppId, setApplyingOppId] = useState<string | null>(null);
  const [appNote, setAppNote] = useState('');
  const [appContact, setAppContact] = useState('');
  const [appConsent, setAppConsent] = useState(false);

  // Invitation reply state
  const [acceptingInvId, setAcceptingInvId] = useState<string | null>(null);
  const [invContact, setInvContact] = useState('');
  const [invConsent, setInvConsent] = useState(false);

  const credibility = useMemo(
    () => computeCredibilityProfile(currentProfile, dbResults),
    [currentProfile, dbResults]
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [oppRes, appRes, invRes] = await Promise.all([
        listOpportunities(),
        currentProfile.role === 'guest' ? Promise.resolve({ items: [], schemaPending: false }) : listApplications(),
        currentProfile.role === 'guest' ? Promise.resolve({ items: [], schemaPending: false }) : listTrialInvitations(),
      ]);
      setOpportunities(oppRes.items);
      setApplications(appRes.items);
      setInvitations(invRes.items);
      setSchemaPending(oppRes.schemaPending || appRes.schemaPending || invRes.schemaPending);
    } finally {
      setLoading(false);
    }
  }, [currentProfile.role]);

  useEffect(() => {
    void load();
  }, [load]);

  const appliedOppIds = useMemo(
    () => new Set(applications.map((a) => a.opportunityId)),
    [applications]
  );

  const myInbox = useMemo(() => {
    const dist = (currentProfile.district || '').toLowerCase();
    return invitations.filter(
      (i) =>
        i.athleteId === currentProfile.id ||
        (i.athleteId === null &&
          (i.targetDistrict === 'All Districts' ||
            (dist && i.targetDistrict.toLowerCase() === dist)))
    );
  }, [invitations, currentProfile.id, currentProfile.district]);

  const handleApply = async (e: React.FormEvent, oppId: string) => {
    e.preventDefault();
    setFeedback(null);
    const res = await applyToOpportunity({
      opportunityId: oppId,
      athlete: currentProfile,
      credibility,
      note: appNote,
      contactNote: appContact,
      guardianConsent: appConsent,
    });
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error || 'Could not submit application.' });
      return;
    }
    setFeedback({
      kind: 'ok',
      text: 'Application sent to Admin / Scout! They will rank applicants by credibility and card score.',
    });
    setApplyingOppId(null);
    setAppNote('');
    setAppContact('');
    setAppConsent(false);
    await load();
  };

  const handleInviteDecision = async (invId: string, status: 'accepted' | 'declined') => {
    setFeedback(null);
    if (status === 'accepted' && !invConsent) {
      setFeedback({
        kind: 'err',
        text: 'Please confirm player/guardian consent before accepting a trial invitation.',
      });
      return;
    }
    const res = await respondToTrialInvitation({
      invitationId: invId,
      status,
      guardianConsent: invConsent,
      contactNote: invContact,
    });
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error || 'Could not update invitation response.' });
      return;
    }
    setFeedback({
      kind: 'ok',
      text: status === 'accepted' ? 'Trial invitation accepted!' : 'Trial invitation declined.',
    });
    setAcceptingInvId(null);
    setInvContact('');
    setInvConsent(false);
    await load();
  };

  return (
    <div
      data-testid="opportunities-page"
      className="min-h-[calc(100vh-4rem)] w-full bg-gradient-to-br from-[#071324] via-[#0C2032] to-[#112A22] px-4 py-8 text-white sm:px-6"
    >
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#A8E6BC]/35 bg-[#0C1D2E]/85 p-6 shadow-xl">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C6F36C]/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#C6F36C]">
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Trials &amp; Scouting Opportunities</span>
            </span>
            <h1 className="font-display-heading text-2xl font-extrabold sm:text-3xl">
              Apply to Trials &amp; Scout Calls
            </h1>
            <p className="max-w-xl text-sm text-[#C4D4EE]">
              Anyone can apply. Scouts see only your district and performance scores until you or your guardian consent to share contact details.
            </p>
          </div>
          <div className="rounded-2xl border border-white/15 bg-black/30 px-4 py-3 text-right text-xs">
            <p className="font-bold text-[#A8E6BC]">Your Readiness Snapshot</p>
            <p className="mt-1 font-mono text-sm font-black text-white">
              Credibility: {credibility.credibilityScore}/100 · {credibility.verifiedTier.toUpperCase()}
            </p>
            <p className="text-[11px] text-[#9FB3D4]">
              Card: {credibility.cardOverall ?? '—'} · Strict Reps: {credibility.strictReps}
            </p>
          </div>
        </header>

        {currentProfile.role === 'guest' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#38BDF8]/40 bg-[#0F2A4D]/70 p-4 text-xs text-[#E0F2FE]">
            <span>You can browse trials as a guest. Sign in or register an Athlete account to apply and view your Trial Inbox.</span>
            <Link to="/login" className="rounded-xl bg-[#38BDF8] px-3.5 py-2 font-black text-[#082032]">
              Sign In / Register
            </Link>
          </div>
        )}

        {schemaPending && (
          <div className="rounded-2xl border border-[#F5C451]/50 bg-[#473308]/60 p-4 text-xs text-[#FEF08A]">
            Scout trial tables are waiting for migration{' '}
            <code className="rounded bg-black/30 px-1.5 py-0.5">
              supabase/migrations/20261220_0002_scout_trainer_courses.sql
            </code>{' '}
            in Supabase SQL Editor.
          </div>
        )}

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

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'open', label: `Open Trials (${opportunities.length})`, icon: Sparkles },
              { id: 'inbox', label: `Trial Inbox (${myInbox.length})`, icon: Inbox },
              { id: 'applications', label: `My Applications (${applications.length})`, icon: Send },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              data-testid={`opp-tab-${id}`}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-extrabold cursor-pointer',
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

        {/* Open Trials */}
        {tab === 'open' && (
          <div className="grid gap-4 md:grid-cols-2">
            {loading ? (
              <p className="text-sm text-[#B9C8E4]">Loading open trials...</p>
            ) : opportunities.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-white/15 bg-white/5 p-8 text-center text-sm text-[#B9C8E4]">
                No open trials have been posted by Admin / Scout yet. Check back soon!
              </div>
            ) : (
              opportunities.map((opp) => {
                const alreadyApplied = appliedOppIds.has(opp.id);
                const isFormOpen = applyingOppId === opp.id;
                return (
                  <article key={opp.id} className="space-y-3 rounded-2xl border border-white/15 bg-[#0E1E32]/85 p-5 shadow-lg">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="rounded-full bg-[#A8E6BC]/20 px-2 py-0.5 text-[10px] font-black uppercase text-[#A8E6BC]">
                          {opp.sportId}
                        </span>
                        <h2 className="mt-1.5 text-lg font-extrabold text-white">{opp.title}</h2>
                        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#B9C8E4]">
                          <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-[#C6F36C]" /> {opp.district} · {opp.venue}</span>
                        </p>
                      </div>
                    </div>
                    {opp.destination && <p className="text-xs text-[#94A3B8]">Destination: {opp.destination}</p>}
                    {opp.trialDate && <p className="text-xs text-[#FDE68A]">Date: {new Date(opp.trialDate).toLocaleString()}</p>}
                    {opp.skillFocus && <p className="text-xs text-[#7DD3FC]">Looking for: {opp.skillFocus}</p>}
                    {opp.description && <p className="text-xs text-[#CBD5E1]">{opp.description}</p>}

                    {alreadyApplied ? (
                      <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#059669]/30 px-3 py-2 text-xs font-bold text-[#6EE7B7]">
                        <CheckCircle2 className="h-4 w-4" /> Applied — ranked in Scout Console
                      </div>
                    ) : currentProfile.role !== 'guest' && !isFormOpen ? (
                      <button
                        type="button"
                        onClick={() => {
                          setApplyingOppId(opp.id);
                          setAppConsent(false);
                        }}
                        className="w-full rounded-xl bg-[#C6F36C] py-2.5 text-xs font-black text-[#09111F] cursor-pointer hover:brightness-105"
                      >
                        Apply for This Trial
                      </button>
                    ) : null}

                    {isFormOpen && (
                      <form onSubmit={(e) => void handleApply(e, opp.id)} className="space-y-2.5 rounded-xl border border-white/15 bg-black/30 p-3">
                        <textarea
                          rows={2}
                          value={appNote}
                          onChange={(e) => setAppNote(e.target.value)}
                          placeholder="Short note (strengths, position, recent experience)"
                          className="w-full rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50"
                        />
                        <input
                          type="text"
                          value={appContact}
                          onChange={(e) => setAppContact(e.target.value)}
                          placeholder="Optional phone/guardian contact (shared only with consent)"
                          className="w-full rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50"
                        />
                        <label className="flex items-start gap-2 text-[11px] text-[#CBD5E1]">
                          <input
                            type="checkbox"
                            checked={appConsent}
                            onChange={(e) => setAppConsent(e.target.checked)}
                            className="mt-0.5"
                          />
                          <span>
                            I (or my parent/guardian if under 18) consent to sharing my district, card scores, and optional contact note with this Scout.
                          </span>
                        </label>
                        <div className="flex gap-2">
                          <button type="submit" className="flex-1 rounded-lg bg-[#C6F36C] py-2 text-xs font-black text-[#09111F] cursor-pointer">
                            Confirm &amp; Apply
                          </button>
                          <button
                            type="button"
                            onClick={() => setApplyingOppId(null)}
                            className="rounded-lg border border-white/20 px-3 py-2 text-xs font-bold text-white cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                  </article>
                );
              })
            )}
          </div>
        )}

        {/* Trial Inbox */}
        {tab === 'inbox' && (
          <div className="space-y-3">
            {myInbox.length === 0 ? (
              <div className="rounded-2xl border border-white/15 bg-white/5 p-8 text-center text-sm text-[#B9C8E4]">
                No trial invitations in your inbox yet.
              </div>
            ) : (
              myInbox.map((inv) => {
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
                  <div key={inv.id} className="space-y-3 rounded-2xl border border-white/15 bg-[#0E1E32]/85 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="rounded-full bg-[#38BDF8]/20 px-2 py-0.5 text-[10px] font-black uppercase text-[#7DD3FC]">
                          {inv.status}
                        </span>
                        <h3 className="mt-1 text-base font-extrabold text-white">{inv.title}</h3>
                        <p className="text-xs text-[#B9C8E4]">
                          {inv.sportId.toUpperCase()} · {inv.venue}
                          {inv.destination ? ` → ${inv.destination}` : ''}
                        </p>
                        {inv.trialDate && <p className="text-xs text-[#FDE68A]">{new Date(inv.trialDate).toLocaleString()}</p>}
                        <p className="mt-1.5 text-xs text-[#E2E8F0]">{inv.message}</p>
                      </div>
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl bg-[#22C55E] px-3 py-1.5 text-xs font-black text-[#052E16]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                      </a>
                    </div>

                    {inv.status === 'pending' && inv.athleteId === currentProfile.id && (
                      acceptingInvId === inv.id ? (
                        <div className="space-y-2 rounded-xl border border-white/15 bg-black/30 p-3">
                          <input
                            type="text"
                            value={invContact}
                            onChange={(e) => setInvContact(e.target.value)}
                            placeholder="Optional guardian/player phone note"
                            className="w-full rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs text-white"
                          />
                          <label className="flex items-start gap-2 text-[11px] text-[#CBD5E1]">
                            <input
                              type="checkbox"
                              checked={invConsent}
                              onChange={(e) => setInvConsent(e.target.checked)}
                              className="mt-0.5"
                            />
                            <span>Player / guardian consents to share attendance &amp; optional contact note.</span>
                          </label>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => void handleInviteDecision(inv.id, 'accepted')}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#22C55E] px-3 py-1.5 text-xs font-black text-[#052E16] cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => setAcceptingInvId(null)}
                              className="rounded-lg border border-white/20 px-3 py-1.5 text-xs text-white cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setAcceptingInvId(inv.id)}
                            className="inline-flex items-center gap-1 rounded-xl bg-[#C6F36C] px-3.5 py-2 text-xs font-black text-[#09111F] cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Accept Trial
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleInviteDecision(inv.id, 'declined')}
                            className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Decline
                          </button>
                        </div>
                      )
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* My Applications */}
        {tab === 'applications' && (
          <div className="space-y-2.5">
            {applications.length === 0 ? (
              <div className="rounded-2xl border border-white/15 bg-white/5 p-8 text-center text-sm text-[#B9C8E4]">
                You haven’t applied to any trials yet.
              </div>
            ) : (
              applications.map((app) => {
                const opp = opportunities.find((o) => o.id === app.opportunityId);
                return (
                  <div key={app.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-white/5 p-4 text-xs">
                    <div>
                      <p className="font-extrabold text-white">{opp?.title || 'Trial Opportunity'}</p>
                      <p className="text-[11px] text-[#B9C8E4]">
                        Credibility: {app.credibilityScore}/100 · Tier: {app.verifiedTier.toUpperCase()} · Strict Reps: {app.strictReps}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#38BDF8]/25 px-3 py-1 text-[10px] font-black uppercase text-[#7DD3FC]">
                      {app.status}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        )}

        <p className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#6EE7B7]" aria-hidden="true" />
          <span>Minor-safety &amp; DPDP Act 2023: Contact info is optional and shared only with explicit player/guardian consent.</span>
        </p>
      </div>
    </div>
  );
}
