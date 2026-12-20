import { describe, expect, it } from 'vitest';
import type { LandmarkFrame } from '@thiran/contracts';
import {
  evaluateAssessmentIntegrity,
  pixelsToCentimeters,
} from '@/lib/integrityChecks';
import {
  listOfflineScores,
  saveOfflineScore,
  syncPendingOfflineScores,
} from '@/adapters/offlineScoreDb';
import {
  buildShareReportUrl,
  buildWhatsAppShareUrl,
  decodeShareReportPayload,
} from '@/adapters/shareReport';
import { parseVoiceAssessorCommand } from '@/adapters/voiceAssessor';

function makeFrame(ts: number, hipY = 0.5, visible = true): LandmarkFrame {
  const vis = visible ? 0.95 : 0.1;
  return {
    timestampMs: ts,
    sourceWidth: 640,
    sourceHeight: 480,
    landmarks: [
      { name: 'nose', x: 0.5, y: 0.2, visibility: vis },
      { name: 'left_hip', x: 0.46, y: hipY, visibility: vis },
      { name: 'right_hip', x: 0.54, y: hipY, visibility: vis },
      { name: 'left_ankle', x: 0.46, y: 0.88, visibility: vis },
    ],
  };
}

describe('Anti-cheating Integrity & Calibration checks', () => {
  it('passes clean single-person monotonic calibrated jump sequence', () => {
    const frames = [makeFrame(0, 0.55), makeFrame(200, 0.45), makeFrame(400, 0.55)];
    const report = evaluateAssessmentIntegrity({
      frames,
      subjectCount: 1,
      calibration: { knownHeightCm: 100, markerPixelHeight: 200 },
      requireCalibration: true,
    });
    expect(report.passed).toBe(true);
    expect(report.score).toBe(100);
    expect(report.pixelsPerCm).toBe(2);
    expect(report.calibratedJumpCm).toBe(24);
    expect(pixelsToCentimeters(80, { knownHeightCm: 100, markerPixelHeight: 200 })).toBe(40);
  });

  it('flags multiple people, timestamp rewind, and long pose-visibility gaps', () => {
    const frames = [
      makeFrame(0, 0.5, true),
      makeFrame(400, 0.5, false),
      makeFrame(2600, 0.5, true),
      makeFrame(2400, 0.5, true), // backwards timestamp!
    ];
    const report = evaluateAssessmentIntegrity({
      frames,
      subjectCount: 2,
      requireCalibration: true,
    });
    expect(report.passed).toBe(false);
    const codes = report.flags.map((f) => f.code);
    expect(codes).toContain('MULTIPLE_PEOPLE_DETECTED');
    expect(codes).toContain('TIMESTAMP_ANOMALY');
    expect(codes).toContain('LONG_OCCLUSION_GAP');
    expect(codes).toContain('CALIBRATION_REQUIRED');
  });
});

describe('Multilingual Voice-First Assessor Parser (EN / TA / HI)', () => {
  it('parses English, Tamil, and Hindi commands accurately', () => {
    expect(parseVoiceAssessorCommand('start flamingo test')).toEqual({ type: 'start_flamingo' });
    expect(parseVoiceAssessorCommand('next athlete')).toEqual({ type: 'next_athlete' });
    expect(parseVoiceAssessorCommand('record 42 reps')).toEqual({ type: 'record_reps', reps: 42 });
    expect(parseVoiceAssessorCommand('top district')).toEqual({ type: 'query_top_district' });
    expect(parseVoiceAssessorCommand('show Chennai')).toEqual({ type: 'query_district', district: 'Chennai' });
    // Tamil
    expect(parseVoiceAssessorCommand('ஃபிளமிங்கோ சோதனை')).toEqual({ type: 'start_flamingo' });
    expect(parseVoiceAssessorCommand('அடுத்த வீரர்')).toEqual({ type: 'next_athlete' });
    // Hindi
    expect(parseVoiceAssessorCommand('फ्लेमिंगो टेस्ट')).toEqual({ type: 'start_flamingo' });
    expect(parseVoiceAssessorCommand('अगला खिलाड़ी')).toEqual({ type: 'next_athlete' });
    expect(parseVoiceAssessorCommand('42 रेप रिकॉर्ड')).toEqual({ type: 'record_reps', reps: 42 });
  });
});

describe('Offline Score-Only Store & WhatsApp Read-Only Report Share', () => {
  it('persists numeric scores only (stripping raw video) and syncs when online', async () => {
    const rawWithExtra = {
      id: 'off-test-1',
      athleteId: 'ath-1',
      athleteName: 'Kavya S.',
      district: 'Madurai',
      sportId: 'flamingo',
      ruleMode: 'strict' as const,
      validReps: 30,
      invalidReps: 2,
      durationMs: 42000,
      integrityScore: 96,
      source: 'voice' as const,
      synced: false,
      createdAt: new Date().toISOString(),
      rawVideoBlob: 'SHOULD_BE_STRIPPED',
    };
    const saved = await saveOfflineScore(rawWithExtra);
    expect('rawVideoBlob' in saved).toBe(false);

    const rows = await listOfflineScores();
    expect(rows.some((r) => r.id === 'off-test-1' && r.validReps === 30)).toBe(true);

    const syncRes = await syncPendingOfflineScores(async () => true);
    expect(syncRes.syncedCount).toBeGreaterThanOrEqual(1);
  });

  it('encodes & decodes read-only report cards and builds WhatsApp share links', () => {
    const payload = {
      athleteName: 'Arjun M.',
      district: 'Coimbatore',
      overall: 84,
      strength: 88,
      form: 91,
      endurance: 78,
      consistency: 75,
      speed: 82,
      agility: 86,
      totalReps: 64,
      strictReps: 42,
      sports: ['Track Sprint Start'],
      generatedAt: '2026-12-20T00:00:00.000Z',
    };
    const url = buildShareReportUrl(payload, 'https://thiran.example');
    const dataParam = new URL(url).searchParams.get('data');
    expect(decodeShareReportPayload(dataParam)).toEqual(payload);

    const waUrl = buildWhatsAppShareUrl(payload, url);
    expect(waUrl.startsWith('https://wa.me/?text=')).toBe(true);
    const decoded = decodeURIComponent(waUrl);
    expect(decoded).toContain('Arjun M.');
    expect(decoded).toContain('Coimbatore');
    expect(decoded).toContain('84/100');
    expect(decoded).toContain('Strength: 88/100');
    expect(decoded).toContain('Form Quality: 91/100');
    expect(decoded).not.toContain('?data=');
    expect(decoded).not.toContain('https://thiran.example');
  });
});
