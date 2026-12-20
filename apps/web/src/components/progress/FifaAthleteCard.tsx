import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Check,
  Copy,
  MapPin,
  MessageCircle,
  QrCode,
  RotateCw,
} from 'lucide-react';
import type { AthleteProfile } from '@thiran/contracts';
import type { AthleteCardStats } from '@/adapters/databaseAdapter';
import { buildShareReportUrl, buildWhatsAppShareUrl } from '@/adapters/shareReport';
import { formatGoalDuration } from '@/components/assess/CelebrationCard';
import { ReportCard3DStage } from '@/components/progress/ReportCard3DStage';
import { generateVerificationId } from '@/lib/workspaceStore';

interface FifaAthleteCardProps {
  athlete: AthleteProfile;
  stats: AthleteCardStats;
  sportLabels: string[];
  avatarUrl?: string;
}

/** Neutral default portrait SVG fallback adapted from GitHub branch `feat/3d-viz-assets` (719fc213) */
export const DEFAULT_AVATAR_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
    <rect width="128" height="128" fill="#1e293b"/>
    <circle cx="64" cy="48" r="24" fill="#cbd5e1"/>
    <path d="M22 114c4-24 22-36 42-36s38 12 42 36" fill="#cbd5e1"/>
  </svg>
`)}`;

/** Score-based stat bar color adapted from GitHub branch `feat/3d-viz-assets` (719fc213) */
export function getStatBarColor(score: number): string {
  if (score >= 85) return '#22c55e'; // Green
  if (score >= 60) return '#eab308'; // Yellow
  if (score >= 40) return '#f97316'; // Orange
  return '#ef4444'; // Red
}

export const SHIELD_CLIP_PATH =
  'polygon(50% 0%, 88% 6%, 100% 10%, 100% 82%, 85% 91%, 50% 100%, 15% 91%, 0% 82%, 0% 10%, 12% 6%)';

/** Metallic tier theme adapted from GitHub branch `feat/3d-viz-assets` athleteCardData.js */
export function resolveCardTier(overall: number | null) {
  const score = overall ?? 0;
  if (score >= 75) {
    return {
      key: 'gold' as const,
      label: 'GOLD',
      border: '#B89428',
      bgGradient: 'linear-gradient(155deg, #FBF0A8 0%, #E5C654 45%, #C7A02C 100%)',
      text: '#2D2204',
      subText: '#4E3B08',
      badgeBg: '#22C55E',
      badgeText: '#052E16',
      panelBg: 'rgba(255,255,255,0.34)',
      barTrack: 'rgba(45,34,4,0.18)',
      barFill: '#2D2204',
    };
  }
  if (score >= 55) {
    return {
      key: 'silver' as const,
      label: 'SILVER',
      border: '#64748B',
      bgGradient: 'linear-gradient(155deg, #F8FAFC 0%, #CBD5E1 48%, #94A3B8 100%)',
      text: '#0F172A',
      subText: '#334155',
      badgeBg: '#F59E0B',
      badgeText: '#2B1608',
      panelBg: 'rgba(255,255,255,0.42)',
      barTrack: 'rgba(15,23,42,0.16)',
      barFill: '#0F172A',
    };
  }
  return {
    key: 'bronze' as const,
    label: 'BRONZE',
    border: '#8C5A32',
    bgGradient: 'linear-gradient(155deg, #EFCBA2 0%, #C68B59 50%, #9C6234 100%)',
    text: '#2B1608',
    subText: '#4D2810',
    badgeBg: '#1E293B',
    badgeText: '#F8FAFC',
    panelBg: 'rgba(255,255,255,0.28)',
    barTrack: 'rgba(43,22,8,0.2)',
    barFill: '#2B1608',
  };
}

const SHEEN_STYLE: React.CSSProperties = {
  background:
    'repeating-linear-gradient(135deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 10px, transparent 10px, transparent 22px)',
};

export function FifaAthleteCard({ athlete, stats, sportLabels, avatarUrl }: FifaAthleteCardProps) {
  const { t } = useTranslation();
  const [flipped, setFlipped] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrFailed, setQrFailed] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  const tier = resolveCardTier(stats.overall);
  const roleLabel = t(`roles.${athlete.role}`);
  const sportLabelsKey = sportLabels.join('\u0000');
  const stableSportLabels = useMemo(
    () => (sportLabelsKey ? sportLabelsKey.split('\u0000') : []),
    [sportLabelsKey]
  );

  const verificationId = useMemo(
    () => generateVerificationId(`${athlete.id}-${athlete.district}-${stats.totalValidReps}`),
    [athlete.id, athlete.district, stats.totalValidReps]
  );

  const sharePayload = useMemo(
    () => ({
      verificationId,
      status: 'valid' as const,
      athleteName: athlete.name,
      district: athlete.district || 'All Districts',
      overall: stats.overall,
      strength: stats.strength,
      form: stats.form,
      endurance: stats.endurance,
      consistency: stats.consistency,
      speed: stats.speed,
      agility: stats.agility,
      totalReps: stats.totalValidReps,
      strictReps: stats.strictReps,
      sports: stableSportLabels,
      generatedAt: athlete.createdAt || '2026-12-20T00:00:00.000Z',
    }),
    [
      verificationId,
      athlete.name,
      athlete.district,
      athlete.createdAt,
      stats.overall,
      stats.strength,
      stats.form,
      stats.endurance,
      stats.consistency,
      stats.speed,
      stats.agility,
      stats.totalValidReps,
      stats.strictReps,
      stableSportLabels,
    ]
  );

  const shareUrl = useMemo(() => buildShareReportUrl(sharePayload), [sharePayload]);
  const whatsappUrl = useMemo(
    () => buildWhatsAppShareUrl(sharePayload, shareUrl),
    [sharePayload, shareUrl]
  );

  useEffect(() => {
    let active = true;
    setQrFailed(false);
    QRCode.toDataURL(shareUrl, {
      width: 320,
      margin: 1,
      color: { dark: '#0B1324', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) {
          setQrDataUrl('');
          setQrFailed(true);
        }
      });
    return () => {
      active = false;
    };
  }, [shareUrl]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore clipboard errors in restricted contexts
    }
  };

  const metricRows = [
    { key: 'strength', value: stats.strength, label: t('fifa.str') },
    { key: 'form', value: stats.form, label: t('fifa.frm') },
    { key: 'endurance', value: stats.endurance, label: t('fifa.end') },
    { key: 'consistency', value: stats.consistency, label: t('fifa.con') },
    { key: 'speed', value: stats.speed, label: t('fifa.spd') },
    { key: 'agility', value: stats.agility, label: t('fifa.agi') },
  ];

  const shieldStyle: React.CSSProperties = {
    clipPath: SHIELD_CLIP_PATH,
    WebkitClipPath: SHIELD_CLIP_PATH,
    background: tier.bgGradient,
    color: tier.text,
    border: `3px solid ${tier.border}`,
    boxShadow: '0 22px 44px rgba(0,0,0,0.34)',
  };

  const frontFace = (
    <div
      style={shieldStyle}
      className="relative flex h-full min-h-[458px] flex-col justify-between overflow-hidden px-5 pb-9 pt-7"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={SHEEN_STYLE} />

      {/* Top Row: OVR + Tier Badge + Shield Avatar */}
      <div className="relative z-10 flex items-center justify-between gap-3 pt-2">
        <div className="text-center">
          <div className="font-display-heading text-5xl font-black leading-none tracking-tight">
            {stats.overall !== null ? stats.overall : '—'}
          </div>
          <div className="mt-0.5 text-[10px] font-black uppercase tracking-wider opacity-85">
            {t('fifa.overallLabel')}
          </div>
          <span
            className="mt-2 inline-block rounded-md px-2 py-0.5 text-[10px] font-black tracking-wider shadow-sm"
            style={{ background: tier.badgeBg, color: tier.badgeText }}
          >
            {athlete.isSample ? t('leaderboard.sampleTag') : tier.label}
          </span>
        </div>

        <div
          className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-full shadow-inner"
          style={{
            background: '#1e293b',
            border: `2.5px solid ${tier.border}`,
          }}
        >
          <img
            src={avatarUrl || DEFAULT_AVATAR_SVG}
            alt={athlete.name}
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = DEFAULT_AVATAR_SVG;
            }}
            data-testid="card-front-avatar"
            className="h-full w-full object-cover"
          />
        </div>
      </div>

      {/* Nameplate Banner (matches feat/3d-viz-assets front shield) */}
      <div
        className="relative z-10 my-3 py-2 text-center"
        style={{
          borderTop: `2px solid ${tier.border}`,
          borderBottom: `2px solid ${tier.border}`,
          background: tier.panelBg,
        }}
      >
        <h3 className="font-display-heading text-xl font-black uppercase tracking-wider">
          {athlete.name}
        </h3>
        <div className="mt-0.5 flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-bold" style={{ color: tier.subText }}>
          <span>{roleLabel}</span>
          {athlete.district && (
            <span className="inline-flex items-center gap-0.5">
              · <MapPin className="h-3 w-3" aria-hidden="true" /> {athlete.district}
            </span>
          )}
        </div>
      </div>

      {/* Sports Pills & Key Summary */}
      <div className="relative z-10 space-y-2.5 text-center">
        <div className="flex flex-wrap justify-center gap-1.5">
          {stableSportLabels.length > 0 ? (
            stableSportLabels.slice(0, 3).map((label) => (
              <span
                key={label}
                className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
                style={{
                  border: `1.5px solid ${tier.border}`,
                  background: tier.panelBg,
                }}
              >
                {label}
              </span>
            ))
          ) : (
            <span className="text-[11px] font-bold opacity-80">{t('fifa.noSportsSelected')}</span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 px-2 text-center text-xs font-extrabold">
          <div className="rounded-xl py-1.5" style={{ background: tier.panelBg }}>
            <span className="block text-[10px] font-bold opacity-80">{t('fifa.strictReps')}</span>
            <span className="font-mono text-base font-black">{stats.strictReps}</span>
          </div>
          <div className="rounded-xl py-1.5" style={{ background: tier.panelBg }}>
            <span className="block text-[10px] font-bold opacity-80">{t('fifa.bestGoal')}</span>
            <span className="font-mono text-base font-black">
              {stats.bestGoalTimeMs ? formatGoalDuration(stats.bestGoalTimeMs) : '—'}
            </span>
          </div>
        </div>

        <button
          type="button"
          tabIndex={flipped ? -1 : 0}
          onClick={() => setFlipped(true)}
          data-testid="flip-card-to-back"
          className="mx-auto flex w-[90%] min-h-9 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black shadow-sm cursor-pointer"
          style={{
            background: tier.text,
            color: '#FFFBEB',
          }}
        >
          <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Flip for QR &amp; Deeper Stats</span>
          <RotateCw className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  /* BACK FACE: Modeled strictly to match the metallic shield front design */
  const backFace = (
    <div
      style={shieldStyle}
      className="relative flex h-full min-h-[458px] flex-col justify-between overflow-hidden px-5 pb-9 pt-7"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={SHEEN_STYLE} />

      <div className="relative z-10 flex items-center justify-between gap-2 pb-2 pt-1" style={{ borderBottom: `2px solid ${tier.border}` }}>
        <div className="flex items-center gap-2.5">
          {qrDataUrl ? (
            <div
              className="rounded-lg bg-white p-1 shadow"
              style={{ border: `2px solid ${tier.border}` }}
              data-testid="card-back-qr-code"
            >
              <img
                src={qrDataUrl}
                alt={`QR verification for ${athlete.name}`}
                className="h-14 w-14 [image-rendering:pixelated]"
              />
            </div>
          ) : (
            <div
              className="flex h-16 w-16 items-center justify-center rounded-lg bg-white/70"
              style={{ border: `2px solid ${tier.border}` }}
              aria-label={qrFailed ? 'QR code unavailable' : 'Generating QR code'}
            >
              <QrCode className="h-6 w-6" aria-hidden="true" />
            </div>
          )}
          <div className="text-left">
            <p className="font-mono text-[10px] font-black">{verificationId} · VALID</p>
            <p className="text-xs font-black uppercase">{athlete.name}</p>
            <p className="text-[10px] font-bold" style={{ color: tier.subText }}>
              {athlete.district || 'All Districts'} · {tier.label}
            </p>
          </div>
        </div>

        <button
          type="button"
          tabIndex={flipped ? 0 : -1}
          onClick={() => setFlipped(false)}
          data-testid="flip-card-to-front"
          aria-label="Flip card to front"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full shadow-sm cursor-pointer"
          style={{ background: tier.text, color: '#FFFBEB' }}
        >
          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Score-Colored Stat Bars (All 6 Full-Name Metrics, adapted from 719fc213) */}
      <div className="relative z-10 my-2 space-y-1.5 rounded-xl p-2.5 text-[10px]" style={{ background: tier.panelBg }}>
        {metricRows.map((item) => {
          const clamped = Math.max(0, Math.min(100, item.value));
          const barColor = getStatBarColor(clamped);
          return (
            <div key={item.key} className="space-y-0.5">
              <div className="flex items-center justify-between gap-2 font-extrabold">
                <span>{item.label}</span>
                <span className="font-mono text-[11px] font-black">
                  {item.value > 0 ? item.value : '—'}
                </span>
              </div>
              <div className="h-[7px] w-full overflow-hidden rounded-full" style={{ background: tier.barTrack }}>
                <div
                  data-testid={`stat-bar-${item.key}`}
                  className="h-full rounded-full"
                  style={{
                    width: `${item.value > 0 ? clamped : 0}%`,
                    backgroundColor: barColor,
                    transition: 'width 0.4s ease, background-color 0.3s ease',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="relative z-10 space-y-1.5">
        <div className="flex items-center gap-1.5">
          <a
            href={whatsappUrl}
            tabIndex={flipped ? 0 : -1}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="share-whatsapp-btn"
            className="inline-flex min-h-8 flex-1 items-center justify-center gap-1 rounded-xl bg-[#22C55E] px-2.5 py-1 text-[11px] font-black text-[#052E16] shadow-sm hover:brightness-105"
          >
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>WhatsApp</span>
          </a>
          <button
            type="button"
            tabIndex={flipped ? 0 : -1}
            onClick={handleCopyLink}
            data-testid="copy-report-link-btn"
            className="inline-flex min-h-8 items-center justify-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-extrabold shadow-sm cursor-pointer"
            style={{ background: tier.panelBg, border: `1.5px solid ${tier.border}`, color: tier.text }}
          >
            {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedLink ? 'Copied' : 'Link'}</span>
          </button>
        </div>

        <button
          type="button"
          tabIndex={flipped ? 0 : -1}
          onClick={() => setFlipped(false)}
          data-testid="flip-card-to-front-bottom"
          className="mx-auto flex w-[90%] min-h-8 items-center justify-center gap-1.5 rounded-xl px-3 py-1 text-[11px] font-black shadow-sm cursor-pointer"
          style={{ background: tier.text, color: '#FFFBEB' }}
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Flip back to Front</span>
        </button>
      </div>
    </div>
  );

  return (
    <ReportCard3DStage
      testId="athlete-performance-card"
      front={frontFace}
      back={backFace}
      flipped={flipped}
      onFlipChange={setFlipped}
      goldEdge={tier.key === 'gold'}
      clipPath={SHIELD_CLIP_PATH}
    />
  );
}
