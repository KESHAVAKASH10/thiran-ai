import { describe, expect, it } from 'vitest';
import {
  KHELO_INDIA_TESTS,
  computeTestPercentile,
  generateWeeklyPlanFromResults,
} from '@/lib/kheloIndiaBattery';
import { generateVerificationId } from '@/lib/workspaceStore';
import { SUPPORTED_LANGUAGES } from '@/i18n/regionalLanguages';

describe('Official Fitness Battery, Para Protocols, Norms & Weekly Plans', () => {
  it('includes all 7 official fitness tests plus 4 Para/Adaptive seated tests', () => {
    const official = KHELO_INDIA_TESTS.filter((t) => !t.isPara).map((t) => t.id);
    const para = KHELO_INDIA_TESTS.filter((t) => t.isPara).map((t) => t.id);
    expect(official).toEqual(
      expect.arrayContaining([
        'bmi',
        'plate_tapping',
        'sit_and_reach',
        'partial_curl_up',
        'dash_50m',
        'run_600m',
        'flamingo',
      ])
    );
    expect(para.length).toBeGreaterThanOrEqual(4);
  });

  it('computes age/gender percentiles with transparent source provenance', () => {
    const fast = computeTestPercentile('dash_50m', 7.2, 14, 'male');
    const slow = computeTestPercentile('dash_50m', 11.4, 14, 'male');
    expect(fast.percentile).toBeGreaterThan(slow.percentile);
    expect(fast.sourceNote).toMatch(/reference bands/i);
  });

  it('generates a 7-day fitness/skill plan targeting weak areas with non-medical disclaimer', () => {
    const plan = generateWeeklyPlanFromResults([
      {
        id: 'r1',
        athleteId: 'a1',
        athleteName: 'Meena',
        district: 'Chennai',
        testId: 'flamingo',
        value: 8,
        unit: 'falls',
        ageYears: 13,
        gender: 'female',
        verifiedReference: true,
        conditionsNote: 'Indoor',
        percentile: 32,
        band: 'Developing',
        isPara: false,
        createdAt: new Date().toISOString(),
      },
    ]);
    expect(plan.days).toHaveLength(7);
    expect(plan.weakAreas).toContain('Single-Leg Balance');
    expect(plan.disclaimer).toMatch(/not medical advice/i);
  });

  it('generates deterministic short verification IDs and supports 7 Indian languages', () => {
    const id1 = generateVerificationId('karthik-chennai-2026');
    const id2 = generateVerificationId('karthik-chennai-2026');
    expect(id1).toBe(id2);
    expect(id1).toMatch(/^TH-[0-9A-F]{4}-[0-9A-F]{4}$/);
    expect(SUPPORTED_LANGUAGES.map((l) => l.code)).toEqual([
      'en',
      'ta',
      'hi',
      'te',
      'kn',
      'ml',
      'bn',
    ]);
  });
});
