export interface ShareableReportCard {
  verificationId?: string;
  status?: 'valid' | 'revoked';
  athleteName: string;
  district: string;
  overall: number | null;
  strength: number;
  form: number;
  endurance: number;
  consistency: number;
  speed: number;
  agility: number;
  totalReps: number;
  strictReps: number;
  sports: string[];
  generatedAt: string;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(encoded: string): string {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/** Encodes numeric scores only (zero raw video!) into a read-only share URL. */
export function buildShareReportUrl(report: ShareableReportCard, origin?: string): string {
  const base =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173');
  const encoded = toBase64Url(JSON.stringify(report));
  return `${base}/report?data=${encoded}`;
}

export function decodeShareReportPayload(encoded: string | null): ShareableReportCard | null {
  if (!encoded) return null;
  try {
    const parsed = JSON.parse(fromBase64Url(encoded)) as ShareableReportCard;
    if (!parsed || typeof parsed.athleteName !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function buildWhatsAppShareUrl(report: ShareableReportCard, _shareUrl?: string): string {
  const lines: string[] = [
    '*Thiran AI — Player Report Card*',
    '',
    `Name: ${report.athleteName}`,
  ];

  if (report.district && report.district.trim()) {
    lines.push(`District: ${report.district.trim()}`);
  }

  if (report.sports.length > 0) {
    lines.push(`Sports: ${report.sports.join(', ')}`);
  }

  lines.push(`Overall Score: ${report.overall !== null ? `${report.overall}/100` : 'Not ranked yet'}`);

  const metricEntries: Array<[string, number]> = [
    ['Strength', report.strength],
    ['Form Quality', report.form],
    ['Endurance', report.endurance],
    ['Consistency', report.consistency],
    ['Speed', report.speed],
    ['Agility', report.agility],
  ];
  const scoredMetrics = metricEntries.filter(([, value]) => value > 0);

  if (scoredMetrics.length > 0) {
    lines.push('', '*Performance Summary*');
    for (const [label, value] of scoredMetrics) {
      lines.push(`• ${label}: ${value}/100`);
    }
  }

  lines.push('', `Total Valid Reps: ${report.totalReps} (${report.strictReps} strict)`);

  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}
