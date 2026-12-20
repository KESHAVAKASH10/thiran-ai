import { useState } from 'react';
import { CheckCircle2, FileText, ShieldCheck, Trash2 } from 'lucide-react';
import { getObservabilityStatus } from '@/lib/observability';
import { workspaceStore } from '@/lib/workspaceStore';

export default function LegalPage() {
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [reason, setReason] = useState('Erase child profile and test scores under DPDP Act 2023');
  const [eraseLocal, setEraseLocal] = useState(true);
  const [submitted, setSubmitted] = useState(false);

  const obs = getObservabilityStatus();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !contact.trim()) return;
    if (eraseLocal) {
      workspaceStore.eraseAllLocalData();
    }
    workspaceStore.logDeletionRequest({
      athleteName: name.trim(),
      emailOrPhone: contact.trim(),
      reason,
    });
    setSubmitted(true);
  };

  return (
    <div
      data-testid="legal-page"
      className="min-h-full bg-[#F5F7FB] px-4 py-10 text-[#101820] sm:px-6"
    >
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="space-y-2 rounded-3xl border border-[#CBD5E1] bg-white p-6 shadow-sm sm:p-8">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E40AF]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Legal, Privacy &amp; India DPDP Act 2023</span>
          </p>
          <h1 className="font-display-heading text-2xl font-extrabold sm:text-3xl">
            Privacy Policy, Consent Notice &amp; Data Deletion
          </h1>
          <p className="text-sm text-[#475569]">
            MediaPipe runs locally on the device. Raw video never leaves your browser; only numeric scores and verified metrics are stored.
          </p>
        </header>

        <section className="grid gap-5 md:grid-cols-2">
          <article className="space-y-2 rounded-2xl border border-[#CBD5E1] bg-white p-5">
            <h2 className="flex items-center gap-2 font-bold text-[#0F172A]">
              <FileText className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
              <span>Privacy Policy</span>
            </h2>
            <p className="text-xs leading-relaxed text-[#475569]">
              Thiran AI practises data minimisation. Camera frames are processed client-side in browser memory and discarded immediately unless a parent/guardian explicitly consents to attach a clip for an appeal. Offline IndexedDB stores numeric scores only.
            </p>
          </article>

          <article className="space-y-2 rounded-2xl border border-[#CBD5E1] bg-white p-5">
            <h2 className="flex items-center gap-2 font-bold text-[#0F172A]">
              <FileText className="h-4 w-4 text-[#7C3AED]" aria-hidden="true" />
              <span>Terms of Use</span>
            </h2>
            <p className="text-xs leading-relaxed text-[#475569]">
              Thiran AI provides youth sports discovery, movement skill education, and fitness screening references. Output metrics are educational and fitness-focused — never medical advice or diagnosis. Schools must obtain parental consent before testing minors.
            </p>
          </article>

          <article className="space-y-2 rounded-2xl border border-[#F5C451] bg-[#FFFBEB] p-5 md:col-span-2">
            <h2 className="font-bold text-[#78350F]">DPDP Act 2023 Parental Consent Notice</h2>
            <p className="text-xs leading-relaxed text-[#92400E]">
              For athletes under 18 years of age, verifiable parental or guardian consent is recorded per child before saving official scores. Parents may view read-only report cards, appeal flagged tests, or request complete erasure of their child’s data at any time using the form below.
            </p>
          </article>
        </section>

        <section className="rounded-3xl border border-[#FCA5A5] bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 font-display-heading text-xl font-extrabold text-[#991B1B]">
            <Trash2 className="h-5 w-5" aria-hidden="true" />
            <span>Erase-My-Data / Deletion Request</span>
          </h2>
          {submitted ? (
            <div
              data-testid="deletion-submitted-banner"
              className="mt-4 flex items-center gap-2 rounded-2xl border border-[#6EE7B7] bg-[#ECFDF5] p-4 text-sm font-semibold text-[#065F46]"
            >
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              <span>Deletion request recorded. Local device scores/preferences were erased as requested.</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Athlete or Parent Name"
                  required
                  className="rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
                />
                <input
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="Parent Email or Phone"
                  required
                  className="rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
                />
              </div>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
              />
              <label className="flex items-center gap-2 text-xs font-semibold text-[#334155]">
                <input
                  type="checkbox"
                  checked={eraseLocal}
                  onChange={(e) => setEraseLocal(e.target.checked)}
                />
                <span>Also immediately clear all data stored in this browser</span>
              </label>
              <button
                type="submit"
                data-testid="submit-deletion-request"
                className="rounded-xl bg-[#B91C1C] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#991B1B] cursor-pointer"
              >
                Submit Deletion Request
              </button>
            </form>
          )}
        </section>

        <footer className="rounded-2xl border border-[#CBD5E1] bg-white px-5 py-3 text-xs text-[#475569]">
          Observability status: Sentry {obs.sentryConnected ? 'connected' : 'ready (awaiting VITE_SENTRY_DSN)'} · PostHog {obs.posthogConnected ? 'connected' : 'ready (awaiting VITE_POSTHOG_KEY)'} · {obs.recentEventsCount} local anonymous telemetry event(s).
        </footer>
      </div>
    </div>
  );
}
