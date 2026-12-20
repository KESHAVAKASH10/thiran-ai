import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import QRCode from 'qrcode';
import { ArrowLeft, Award, Check, Copy, MapPin, MessageCircle, QrCode, RotateCw, ShieldCheck, Trophy } from 'lucide-react';
import { buildWhatsAppShareUrl, decodeShareReportPayload } from '@/adapters/shareReport';
import { ReportCard3DStage } from '@/components/progress/ReportCard3DStage';
import {
  DEFAULT_AVATAR_SVG,
  SHIELD_CLIP_PATH,
  getStatBarColor,
  resolveCardTier,
} from '@/components/progress/FifaAthleteCard';
import { generateVerificationId, workspaceStore } from '@/lib/workspaceStore';
import { ThiranLogoMark } from '@/components/layout/ThiranLogoMark';

export default function SharedReportPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [copied, setCopied] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const report = useMemo(
    () => decodeShareReportPayload(searchParams.get('data')),
    [searchParams]
  );

  const verificationId = useMemo(() => {
    if (!report) return '';
    return (
      report.verificationId ||
      generateVerificationId(`${report.athleteName}-${report.district}-${report.generatedAt}`)
    );
  }, [report]);

  const registryStatus = useMemo<'valid' | 'revoked'>(() => {
    if (!report) return 'revoked';
    if (report.status === 'revoked') return 'revoked';
    const reg = workspaceStore.getVerifications()[verificationId];
    return reg?.status ?? 'valid';
  }, [report, verificationId]);

  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';

  useEffect(() => {
    if (!shareUrl || !report) return;
    let active = true;
    QRCode.toDataURL(shareUrl, {
      width: 320,
      margin: 1,
      color: { dark: '#0B1324', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [shareUrl, report]);

  if (!report) {
    return (
      <div className="min-h-screen bg-[#0A1324] px-4 py-16 text-white">
        <div className="mx-auto max-w-md rounded-3xl border border-white/20 bg-[#12203A] p-8 text-center">
          <Trophy className="mx-auto h-10 w-10 text-[#F5C451]" aria-hidden="true" />
          <h1 className="font-display-heading mt-4 text-2xl font-extrabold">
            Report Link Invalid
          </h1>
          <p className="mt-2 text-sm text-[#B9C8E4]">
            This read-only report card link is missing or damaged. Ask the coach or athlete to share a fresh link.
          </p>
        </div>
      </div>
    );
  }

  const whatsappUrl = buildWhatsAppShareUrl(report, shareUrl);

  const metrics = [
    { label: t('fifa.str'), value: report.strength, color: '#C6F36C' },
    { label: t('fifa.frm'), value: report.form, color: '#67E8F9' },
    { label: t('fifa.end'), value: report.endurance, color: '#FDE047' },
    { label: t('fifa.con'), value: report.consistency, color: '#FDBA74' },
    { label: t('fifa.spd'), value: report.speed, color: '#C4B5FD' },
    { label: t('fifa.agi'), value: report.agility, color: '#86EFAC' },
  ];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const tier = resolveCardTier(report.overall);
  const shieldStyle: React.CSSProperties = {
    clipPath: SHIELD_CLIP_PATH,
    WebkitClipPath: SHIELD_CLIP_PATH,
    background: tier.bgGradient,
    color: tier.text,
    border: `3px solid ${tier.border}`,
    boxShadow: '0 22px 44px rgba(0,0,0,0.45)',
  };
  const sheenStyle: React.CSSProperties = {
    background:
      'repeating-linear-gradient(135deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 10px, transparent 10px, transparent 22px)',
  };
  const frontFace = (
    <article
      style={shieldStyle}
      className="relative flex h-full min-h-[458px] flex-col justify-between overflow-hidden px-5 pb-9 pt-7"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={sheenStyle} />
      <div className="relative z-10 flex items-center justify-between gap-3 pt-2">
        <div className="text-center">
          <div className="font-display-heading text-5xl font-black leading-none">
            {report.overall !== null ? report.overall : '—'}
          </div>
          <div className="mt-0.5 text-[10px] font-black uppercase tracking-wider opacity-85">
            {t('fifa.overallLabel')}
          </div>
          <span
            data-testid="report-verification-badge"
            className="mt-2 inline-block rounded-md px-2 py-0.5 font-mono text-[9px] font-black"
            style={{ background: registryStatus === 'valid' ? tier.badgeBg : '#DC2626', color: registryStatus === 'valid' ? tier.badgeText : '#FFFFFF' }}
          >
            {verificationId} · {registryStatus.toUpperCase()}
          </span>
        </div>

        <div
          className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-full shadow-inner"
          style={{ background: '#1e293b', border: `2.5px solid ${tier.border}` }}
        >
          <img
            src={DEFAULT_AVATAR_SVG}
            alt={report.athleteName}
            className="h-full w-full object-cover"
          />
        </div>
      </div>

      <div
        className="relative z-10 my-3 py-2 text-center"
        style={{
          borderTop: `2px solid ${tier.border}`,
          borderBottom: `2px solid ${tier.border}`,
          background: tier.panelBg,
        }}
      >
        <h1 className="font-display-heading text-xl font-black uppercase tracking-wider">
          {report.athleteName}
        </h1>
        <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-bold" style={{ color: tier.subText }}>
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{report.district}</span>
        </p>
      </div>

      <div className="relative z-10 space-y-2.5 text-center">
        {report.sports.length > 0 && (
          <div className="flex flex-wrap justify-center gap-1.5">
            {report.sports.slice(0, 3).map((sp) => (
              <span
                key={sp}
                className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase"
                style={{ border: `1.5px solid ${tier.border}`, background: tier.panelBg }}
              >
                {sp}
              </span>
            ))}
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 px-2 text-xs font-extrabold">
          <div className="rounded-xl py-1.5" style={{ background: tier.panelBg }}>
            <span className="block text-[10px] opacity-80">Total Reps</span>
            <span className="font-mono text-base font-black">{report.totalReps}</span>
          </div>
          <div className="rounded-xl py-1.5" style={{ background: tier.panelBg }}>
            <span className="block text-[10px] opacity-80">Strict Reps</span>
            <span className="font-mono text-base font-black">{report.strictReps}</span>
          </div>
        </div>
        <button
          type="button"
          tabIndex={flipped ? -1 : 0}
          onClick={() => setFlipped(true)}
          className="mx-auto flex w-[90%] min-h-9 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black shadow-sm cursor-pointer"
          style={{ background: tier.text, color: '#FFFBEB' }}
        >
          <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Flip for QR &amp; Deeper Info</span>
          <RotateCw className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
    </article>
  );

  const backFace = (
    <article
      style={shieldStyle}
      className="relative flex h-full min-h-[458px] flex-col justify-between overflow-hidden px-5 pb-9 pt-7"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={sheenStyle} />
      <div className="relative z-10 flex items-center justify-between gap-2 pb-2 pt-1" style={{ borderBottom: `2px solid ${tier.border}` }}>
        <div className="flex items-center gap-2.5">
          {qrDataUrl ? (
            <div className="rounded-lg bg-white p-1 shadow" style={{ border: `2px solid ${tier.border}` }} data-testid="report-qr-code">
              <img src={qrDataUrl} alt={`Verification QR code for ${verificationId}`} className="h-14 w-14 [image-rendering:pixelated]" />
            </div>
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-white/70" style={{ border: `2px solid ${tier.border}` }}>
              <QrCode className="h-6 w-6" aria-hidden="true" />
            </div>
          )}
          <div>
            <p className="font-mono text-[10px] font-black">{verificationId} · {registryStatus.toUpperCase()}</p>
            <p className="text-xs font-black uppercase">{report.athleteName}</p>
            <p className="text-[10px] font-bold" style={{ color: tier.subText }}>{report.district} · {tier.label}</p>
          </div>
        </div>
        <button
          type="button"
          tabIndex={flipped ? 0 : -1}
          onClick={() => setFlipped(false)}
          aria-label="Flip report card to front"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full shadow-sm cursor-pointer"
          style={{ background: tier.text, color: '#FFFBEB' }}
        >
          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="relative z-10 my-2 space-y-1.5 rounded-xl p-2.5 text-[10px]" style={{ background: tier.panelBg }}>
        {metrics.map((m) => {
          const clamped = Math.max(0, Math.min(100, m.value));
          return (
            <div key={m.label} className="space-y-0.5">
              <div className="flex items-center justify-between gap-2 font-extrabold">
                <span>{m.label}</span>
                <span className="font-mono text-[11px] font-black">{m.value > 0 ? `${m.value}/100` : '—'}</span>
              </div>
              <div className="h-[7px] w-full overflow-hidden rounded-full" style={{ background: tier.barTrack }}>
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${m.value > 0 ? clamped : 0}%`,
                    backgroundColor: getStatBarColor(clamped),
                    transition: 'width 0.4s ease, background-color 0.3s ease',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="relative z-10 space-y-1.5">
        {report.sports.length > 0 && (
          <div className="flex flex-wrap justify-center gap-1 text-[9px] font-extrabold">
            <Award className="h-3 w-3" aria-hidden="true" />
            {report.sports.slice(0, 3).map((sp) => (
              <span key={sp} className="rounded-full px-1.5 py-0.5" style={{ background: tier.panelBg }}>{sp}</span>
            ))}
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <a
            href={whatsappUrl}
            tabIndex={flipped ? 0 : -1}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-8 flex-1 items-center justify-center gap-1 rounded-xl bg-[#22C55E] px-2.5 py-1 text-[11px] font-black text-[#052E16] shadow-sm hover:brightness-105"
          >
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>WhatsApp</span>
          </a>
          <button
            type="button"
            tabIndex={flipped ? 0 : -1}
            onClick={handleCopy}
            className="inline-flex min-h-8 items-center justify-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-extrabold shadow-sm cursor-pointer"
            style={{ background: tier.panelBg, border: `1.5px solid ${tier.border}`, color: tier.text }}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Link'}</span>
          </button>
        </div>
        <button
          type="button"
          tabIndex={flipped ? 0 : -1}
          onClick={() => setFlipped(false)}
          className="mx-auto flex w-[90%] min-h-8 items-center justify-center gap-1.5 rounded-xl px-3 py-1 text-[11px] font-black shadow-sm cursor-pointer"
          style={{ background: tier.text, color: '#FFFBEB' }}
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Flip back to Front</span>
        </button>
      </div>
    </article>
  );

  return (
    <div
      data-testid="shared-report-page"
      className="thiran-admin-stadium-bg flex min-h-screen flex-col justify-center px-4 py-10 text-white sm:px-6"
    >
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ThiranLogoMark className="h-9 w-9" />
            <div>
              <p className="font-display-heading text-lg font-extrabold leading-none">Thiran AI</p>
              <p className="text-[11px] font-semibold text-[#B9C8E4]">
                3D Read-Only Parent &amp; Coach Report Card
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6EE7B7]/45 bg-[#064E3B]/55 px-3 py-1 text-[11px] font-bold text-[#6EE7B7]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Scores Only · No Raw Video</span>
          </span>
        </div>

        <ReportCard3DStage
          testId="shared-report-3d-card"
          front={frontFace}
          back={backFace}
          flipped={flipped}
          onFlipChange={setFlipped}
          goldEdge={tier.key === 'gold'}
          clipPath={SHIELD_CLIP_PATH}
        />
      </div>
    </div>
  );
}
