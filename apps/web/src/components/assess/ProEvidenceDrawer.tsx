import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  FileCheck2,
  Gauge,
  Info,
  Layers,
} from 'lucide-react';
import type { EvidenceReceipt, ObservationItem, ReadinessReasonCode } from '@thiran/contracts';
import { DrawerDialog } from '@/components/ui/DrawerDialog';
import { translateReasonCode } from '@/i18n';
import { cn } from '@/lib/cn';

interface ProEvidenceDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  receipt: EvidenceReceipt | null;
  activeReasonCodes?: ReadinessReasonCode[];
}

function getSeverityMeta(severity: ObservationItem['severity']) {
  if (severity === 'positive') {
    return {
      icon: CheckCircle2,
      colorClass: 'text-[var(--status-positive)]',
      borderClass: 'border-[var(--status-positive)]/40',
    };
  }
  if (severity === 'caution') {
    return {
      icon: AlertTriangle,
      colorClass: 'text-[var(--status-warning)]',
      borderClass: 'border-[var(--status-warning)]/40',
    };
  }
  return {
    icon: Info,
    colorClass: 'text-[var(--accent)]',
    borderClass: 'border-[var(--border)]',
  };
}

export function ProEvidenceDrawer({
  open,
  onOpenChange,
  receipt,
  activeReasonCodes = [],
}: ProEvidenceDrawerProps) {
  const { t } = useTranslation();

  const reasonCodesToDisplay =
    receipt && receipt.reasonCodes.length > 0 ? receipt.reasonCodes : activeReasonCodes;

  const diagnosticEntries = receipt?.diagnostics ? Object.entries(receipt.diagnostics) : [];

  return (
    <DrawerDialog
      open={open}
      onOpenChange={onOpenChange}
      side="right"
      title={t('assess.drawer.title')}
      description={t('assess.drawer.subtitle')}
      closeLabel={t('assess.drawer.close')}
    >
      {!receipt ? (
        <div className="space-y-5">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm text-[var(--text-muted)]">
            {t('assess.noEvidenceYet')}
          </div>

          {reasonCodesToDisplay.length > 0 && (
            <section aria-label={t('assess.drawer.reasonCodes')} className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                {t('assess.drawer.reasonCodes')}
              </h3>
              <ul className="space-y-2">
                {reasonCodesToDisplay.map((code) => (
                  <li
                    key={code}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm"
                  >
                    <div className="font-mono text-xs font-bold text-[var(--accent)]">{code}</div>
                    <p className="mt-0.5 text-[var(--text)]">{translateReasonCode(t, code)}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Core receipt metrics */}
          <section className="grid grid-cols-3 gap-2.5" aria-label={t('assess.drawer.title')}>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('assess.drawer.frames')}</span>
              </div>
              <p
                className="mt-1.5 font-mono text-lg font-bold text-[var(--text)]"
                data-testid="drawer-frames-analyzed"
              >
                {receipt.framesAnalyzed}
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <Gauge className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('assess.drawer.readinessScore')}</span>
              </div>
              <p
                className="mt-1.5 font-mono text-lg font-bold text-[var(--accent)]"
                data-testid="drawer-readiness-score"
              >
                {receipt.readinessScore}
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <FileCheck2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('assess.drawer.qualityTier')}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-1.5">
                {receipt.qualityTier === 'sufficient' ? (
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-[var(--status-positive)]"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertCircle
                    className="h-4 w-4 shrink-0 text-[var(--status-warning)]"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={cn(
                    'text-sm font-bold capitalize',
                    receipt.qualityTier === 'sufficient'
                      ? 'text-[var(--status-positive)]'
                      : 'text-[var(--status-warning)]'
                  )}
                  data-testid="drawer-quality-tier"
                >
                  {receipt.qualityTier}
                </span>
              </div>
            </div>
          </section>

          {/* Readiness Reason Codes */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {t('assess.drawer.reasonCodes')}
            </h3>
            {reasonCodesToDisplay.length === 0 ? (
              <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--text-muted)]">
                —
              </p>
            ) : (
              <ul className="space-y-2">
                {reasonCodesToDisplay.map((code) => (
                  <li
                    key={code}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm"
                  >
                    <div className="font-mono text-xs font-bold text-[var(--accent)]">{code}</div>
                    <p className="mt-0.5 text-[var(--text)]">{translateReasonCode(t, code)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Observations with confidence scores and metrics */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {t('assess.observationsHeading')}
            </h3>
            {receipt.observations.length === 0 ? (
              <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--text-muted)]">
                {t('assess.noEvidenceYet')}
              </p>
            ) : (
              <ul className="space-y-3">
                {receipt.observations.map((obs) => {
                  const meta = getSeverityMeta(obs.severity);
                  const SeverityIcon = meta.icon;
                  const metricEntries = obs.metrics ? Object.entries(obs.metrics) : [];
                  return (
                    <li
                      key={obs.id}
                      className={cn(
                        'rounded-2xl border bg-[var(--surface)] p-3.5',
                        meta.borderClass
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <SeverityIcon
                            className={cn('h-4 w-4 shrink-0', meta.colorClass)}
                            aria-hidden="true"
                          />
                          <span className="text-sm font-bold text-[var(--text)]">
                            {t(obs.labelKey, { defaultValue: obs.fallbackLabel })}
                          </span>
                        </div>
                        <span className="shrink-0 rounded-md bg-[var(--surface-elevated)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--accent)]">
                          {Math.round(obs.confidence * 100)}%
                        </span>
                      </div>

                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                        {t(obs.summaryKey, { defaultValue: obs.fallbackSummary })}
                      </p>

                      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 font-mono text-[var(--text-muted)]">
                          {(obs.timestampMs / 1000).toFixed(2)}s
                        </span>
                        {metricEntries.map(([metricKey, metricVal]) => (
                          <span
                            key={metricKey}
                            className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 font-mono text-[var(--text)]"
                          >
                            {metricKey}: {String(metricVal)}
                          </span>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Adapter diagnostics */}
          <section className="space-y-2.5">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('assess.drawer.diagnostics')}</span>
            </h3>
            {diagnosticEntries.length === 0 ? (
              <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--text-muted)]">
                —
              </p>
            ) : (
              <dl className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
                {diagnosticEntries.map(([key, value]) => (
                  <div key={key} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                    <dt className="font-mono text-[var(--text-muted)]">{key}</dt>
                    <dd className="font-mono font-semibold text-[var(--text)]">{String(value)}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>
        </div>
      )}
    </DrawerDialog>
  );
}
