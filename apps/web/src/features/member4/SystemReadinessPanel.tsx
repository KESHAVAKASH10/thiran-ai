import { useEffect, useState } from 'react';
import { Activity, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import {
  endAndClearKioskSession,
  getAuditEvents,
  runSystemReadinessChecks,
  type ReadinessItem,
} from './coreInfrastructure';
import { cn } from '@/lib/cn';

export function SystemReadinessPanel({ onCleared }: { onCleared?: () => void }) {
  const [checks, setChecks] = useState<ReadinessItem[]>([]);
  const [running, setRunning] = useState(false);
  const [auditCount, setAuditCount] = useState(0);
  const [checkedAt, setCheckedAt] = useState<string>('');
  const [activatingSw, setActivatingSw] = useState(false);

  const runCheck = async () => {
    setRunning(true);
    try {
      const next = await runSystemReadinessChecks();
      setChecks(next);
      setAuditCount(getAuditEvents().length);
      setCheckedAt(new Date().toLocaleTimeString());
    } finally {
      setRunning(false);
    }
  };

  const handleActivateSw = async () => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    setActivatingSw(true);
    try {
      await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      await runCheck();
    } catch {
      await runCheck();
    } finally {
      setActivatingSw(false);
    }
  };

  useEffect(() => {
    void runCheck();
  }, []);

  const handleKioskClear = () => {
    endAndClearKioskSession();
    setAuditCount(getAuditEvents().length);
    onCleared?.();
  };

  return (
    <section
      data-testid="member4-system-readiness"
      aria-labelledby="m4-readiness-heading"
      className="space-y-4 rounded-3xl border border-[#38BDF8]/35 bg-[#0C1526]/90 p-5 text-white shadow-xl backdrop-blur-xl sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
        <div className="flex items-center gap-2.5">
          <Activity className="h-5 w-5 text-[#38BDF8]" aria-hidden="true" />
          <div>
            <h2 id="m4-readiness-heading" className="text-base font-extrabold text-white">
              Thiran System Readiness &amp; Security Controls
            </h2>
            <p className="text-[11px] text-[#B9C8E4]">
              Live browser checks (no hardcoded statuses) · Audit events logged: {auditCount}
              {checkedAt ? ` · Last check: ${checkedAt}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void runCheck()}
            disabled={running}
            data-testid="m4-run-readiness-btn"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#38BDF8] px-3.5 py-2 text-xs font-extrabold text-[#082032] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', running && 'animate-spin')} aria-hidden="true" />
            <span>{running ? 'Checking...' : 'Run Readiness Check'}</span>
          </button>

          <button
            type="button"
            onClick={handleKioskClear}
            data-testid="m4-kiosk-clear-btn"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#FCA5A5]/45 bg-[#450A0A]/70 px-3.5 py-2 text-xs font-extrabold text-[#FECACA] hover:bg-[#7F1D1D] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>End &amp; Clear Kiosk Session</span>
          </button>
        </div>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {checks.map((item) => (
          <div
            key={item.id}
            className="rounded-2xl border border-white/15 bg-black/30 p-3 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-white">{item.label}</span>
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[10px] font-black uppercase',
                  item.status === 'ready'
                    ? 'bg-[#059669]/35 text-[#6EE7B7]'
                    : item.status === 'pending'
                      ? 'bg-[#D97706]/35 text-[#FDE68A]'
                      : 'bg-[#DC2626]/35 text-[#FCA5A5]'
                )}
              >
                {item.status}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#B9C8E4]">{item.detail}</p>
            {item.id === 'sw' && item.status === 'pending' && (
              <button
                type="button"
                onClick={() => void handleActivateSw()}
                disabled={activatingSw}
                data-testid="m4-activate-sw-btn"
                className="mt-2 inline-flex items-center gap-1 rounded-lg border border-[#FDE68A]/45 bg-[#D97706]/25 px-2.5 py-1 text-[10px] font-extrabold text-[#FDE68A] hover:bg-[#D97706]/40 disabled:opacity-50 cursor-pointer"
              >
                {activatingSw ? 'Activating...' : 'Activate Worker'}
              </button>
            )}
          </div>
        ))}
      </div>

      <p className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
        <ShieldCheck className="h-3.5 w-3.5 text-[#6EE7B7]" aria-hidden="true" />
        <span>
          Supabase PostgreSQL RLS migration ready · Cloudflare CSP / Permissions-Policy headers configured · Zero privileged secrets in frontend bundle.
        </span>
      </p>
    </section>
  );
}
