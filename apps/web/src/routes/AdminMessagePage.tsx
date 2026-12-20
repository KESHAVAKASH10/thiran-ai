import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import type { AthleteProfile } from '@thiran/contracts';
import { useAppContext } from '@/context/AppContext';
import {
  buildTrialInviteWhatsAppUrl,
  fetchRealScoutRoster,
  listTrialInvitations,
  sendTrialInvitation,
  type TrialInvitation,
} from '@/features/scoutTrainer/scoutService';
import { cn } from '@/lib/cn';

const SPORTS_OPTIONS = [
  { id: 'cricket', label: 'Cricket' },
  { id: 'football', label: 'Football' },
  { id: 'badminton', label: 'Badminton' },
  { id: 'kabaddi', label: 'Kabaddi' },
  { id: 'sprint', label: 'Sprint' },
  { id: 'squat', label: 'Squat' },
  { id: 'pushup', label: 'Push-Up' },
  { id: 'pullup', label: 'Pull-Up' },
  { id: 'vertical_jump', label: 'Vertical Jump' },
];

export default function AdminMessagePage() {
  const { currentProfile } = useAppContext();
  const isAdmin = currentProfile.role === 'admin';

  const [athletes, setAthletes] = useState<AthleteProfile[]>([]);
  const [sentMessages, setSentMessages] = useState<TrialInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [schemaPending, setSchemaPending] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [selectedAthleteId, setSelectedAthleteId] = useState<string>('');
  const [subject, setSubject] = useState('');
  const [sportId, setSportId] = useState('cricket');
  const [venue, setVenue] = useState('');
  const [destination, setDestination] = useState('');
  const [trialDate, setTrialDate] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [lastWhatsappUrl, setLastWhatsappUrl] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [roster, inv] = await Promise.all([fetchRealScoutRoster(), listTrialInvitations()]);
      setAthletes(roster.athletes);
      setSentMessages(inv.items);
      setSchemaPending(roster.schemaPending || inv.schemaPending);
      if (!selectedAthleteId && roster.athletes[0]) {
        setSelectedAthleteId(roster.athletes[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedAthleteId]);

  useEffect(() => {
    if (isAdmin) void load();
  }, [isAdmin, load]);

  if (!isAdmin) {
    return (
      <div className="min-h-[calc(100vh-4rem)] w-full bg-[#0A1324] px-4 py-16 text-center text-white">
        <div className="mx-auto max-w-md rounded-3xl border border-[#F5C451]/45 bg-[#12203A] p-8">
          <ShieldCheck className="mx-auto h-10 w-10 text-[#F5C451]" aria-hidden="true" />
          <h1 className="font-display-heading mt-3 text-xl font-extrabold">Admin / Scout Access Required</h1>
          <p className="mt-2 text-sm text-[#B9C8E4]">Sign in with your verified Admin / Scout account to message athletes.</p>
          <Link to="/login" className="mt-5 inline-flex rounded-xl bg-[#C6F36C] px-5 py-2.5 text-sm font-black text-[#09111F]">
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const targetAthlete = athletes.find((a) => a.id === selectedAthleteId) ?? null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!targetAthlete) {
      setFeedback({ kind: 'err', text: 'Select a registered athlete first.' });
      return;
    }
    setSending(true);
    try {
      const res = await sendTrialInvitation({
        athleteId: targetAthlete.id,
        targetDistrict: targetAthlete.district || 'All Districts',
        sportId,
        title: subject.trim(),
        message: messageBody.trim(),
        venue: venue.trim() || 'In-App Direct Message',
        destination: destination.trim(),
        trialDate: trialDate ? new Date(trialDate).toISOString() : null,
      });
      if (!res.ok) {
        setFeedback({ kind: 'err', text: res.error || 'Could not deliver message.' });
        return;
      }
      setLastWhatsappUrl(
        buildTrialInviteWhatsAppUrl({
          title: subject.trim(),
          sportLabel: sportId,
          district: targetAthlete.district,
          venue: venue.trim() || 'Direct Message',
          destination: destination.trim(),
          trialDate: trialDate ? new Date(trialDate).toISOString() : null,
          message: messageBody.trim(),
        })
      );
      setFeedback({
        kind: 'ok',
        text: `Message sent directly to ${targetAthlete.name}'s Trial Inbox!`,
      });
      setSubject('');
      setVenue('');
      setDestination('');
      setTrialDate('');
      setMessageBody('');
      await load();
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      data-testid="admin-message-page"
      className="min-h-[calc(100vh-4rem)] w-full bg-gradient-to-br from-[#0A1324] via-[#131F3E] to-[#0E2B2A] px-4 py-8 text-white sm:px-6"
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#38BDF8]/35 bg-[#0F1F3A]/90 p-6 shadow-xl">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#38BDF8]/20 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#7DD3FC]">
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Admin / Scout Direct Messaging</span>
            </span>
            <h1 className="font-display-heading text-2xl font-extrabold sm:text-3xl">
              Send Message to Specific Athlete
            </h1>
            <p className="max-w-2xl text-sm text-[#B9C8E4]">
              Messages are caught immediately inside the selected athlete’s in-app <strong>Trial Inbox</strong> (`/opportunities`) — plus a one-tap WhatsApp share link.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            <span>Refresh</span>
          </button>
        </header>

        {schemaPending && (
          <div className="rounded-2xl border border-[#F5C451]/50 bg-[#473308]/55 p-4 text-xs text-[#FEF08A]">
            Run <code className="rounded bg-black/30 px-1.5 py-0.5">supabase/migrations/20261220_0002_scout_trainer_courses.sql</code> in Supabase SQL Editor to enable real-athlete direct messaging.
          </div>
        )}

        {feedback && (
          <div
            role={feedback.kind === 'err' ? 'alert' : 'status'}
            data-testid="admin-message-feedback"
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

        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="space-y-4 rounded-3xl border border-white/15 bg-black/25 p-5 lg:col-span-5"
          >
            <h2 className="text-sm font-extrabold text-[#C6F36C]">Compose Direct Message</h2>

            <div>
              <label htmlFor="msg-athlete" className="block text-[11px] font-bold uppercase tracking-wider text-[#B9C8E4]">
                Select Registered Athlete (Real Data)
              </label>
              <select
                id="msg-athlete"
                required
                value={selectedAthleteId}
                onChange={(e) => setSelectedAthleteId(e.target.value)}
                data-testid="admin-msg-athlete-select"
                className="mt-1 w-full rounded-xl border border-white/20 bg-[#0E1B33] px-3 py-2.5 text-sm text-white"
              >
                {athletes.length === 0 ? (
                  <option value="">No registered athletes yet</option>
                ) : (
                  athletes.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.district})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={sportId}
                onChange={(e) => setSportId(e.target.value)}
                className="rounded-xl border border-white/20 bg-[#0E1B33] px-3 py-2 text-xs text-white"
              >
                {SPORTS_OPTIONS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              <input
                type="datetime-local"
                value={trialDate}
                onChange={(e) => setTrialDate(e.target.value)}
                className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white"
              />
            </div>

            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject (e.g., Sunday Fast Bowling Trial)"
              data-testid="admin-msg-subject"
              className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2.5 text-sm text-white placeholder:text-white/50"
            />

            <input
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Optional Venue (X Place)"
              className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50"
            />

            <input
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="Optional Destination / Directions (Y Destination)"
              className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50"
            />

            <textarea
              rows={4}
              required
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              placeholder="Write your message or trial request for this athlete..."
              data-testid="admin-msg-body"
              className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2.5 text-sm text-white placeholder:text-white/50"
            />

            <button
              type="submit"
              disabled={sending || athletes.length === 0}
              data-testid="admin-msg-send-btn"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C6F36C] py-2.5 text-sm font-black text-[#09111F] cursor-pointer disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>{sending ? 'Sending...' : 'Send to Athlete Inbox'}</span>
            </button>

            {lastWhatsappUrl && (
              <a
                href={lastWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#22C55E] py-2 text-xs font-black text-[#052E16]"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Also Share on WhatsApp</span>
              </a>
            )}
          </form>

          <div className="space-y-3 lg:col-span-7">
            <h2 className="text-sm font-extrabold text-white">Sent Messages &amp; Inbox Responses ({sentMessages.length})</h2>
            {sentMessages.length === 0 ? (
              <p className="rounded-2xl border border-white/15 bg-white/5 p-8 text-center text-xs text-[#9FB3D4]">
                No messages sent yet. Choose an athlete on the left to deliver a direct message to their inbox.
              </p>
            ) : (
              sentMessages.map((msg) => {
                const ath = athletes.find((a) => a.id === msg.athleteId);
                return (
                  <div key={msg.id} className="rounded-2xl border border-white/15 bg-white/5 p-4 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-white">{msg.title}</p>
                        <p className="text-[11px] text-[#7DD3FC]">
                          To: {ath ? `${ath.name} (${ath.district})` : `District: ${msg.targetDistrict}`} · {msg.sportId.toUpperCase()}
                        </p>
                        <p className="mt-1.5 text-xs text-[#E2E8F0]">{msg.message}</p>
                        {msg.status === 'accepted' && msg.contactNote && (
                          <p className="mt-1 flex items-center gap-1 text-[11px] text-[#6EE7B7]">
                            <CheckCircle2 className="h-3 w-3" /> Accepted · Contact: {msg.contactNote}
                          </p>
                        )}
                      </div>
                      <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-black uppercase text-[#FDE68A]">
                        {msg.status}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
