import { beforeEach, describe, expect, it } from 'vitest';
import type { AthleteProfile, StrictResultRecord } from '@thiran/contracts';
import {
  buildCourseShareWhatsAppUrl,
  buildTrialInviteWhatsAppUrl,
  computeCredibilityProfile,
  importCourseByShareCode,
  saveCustomCourse,
} from '../scoutService';
import { computeBeforeAfterComparison } from '../personalTrainerService';
import { CRICKET_DRILLS, evaluateCricketDrill } from '../cricketDrills';

const ATHLETE: AthleteProfile = {
  id: 'real-ath-1',
  role: 'athlete',
  name: 'Kavya S.',
  district: 'Madurai',
  preferredSports: ['squat'],
  createdAt: '2026-12-01T00:00:00Z',
};

describe('Scout / Admin Credibility, Outreach, Trainer & Custom Courses', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('ignores sample rows and labels zero-session athletes as new while still allowing applications', () => {
    const sampleOnly: StrictResultRecord[] = [
      {
        id: 'sample-1',
        athleteId: ATHLETE.id,
        athleteName: ATHLETE.name,
        district: ATHLETE.district,
        sportId: 'squat',
        protocolId: 'proto_squat_depth',
        ruleMode: 'strict',
        validReps: 30,
        invalidReps: 0,
        unassessableCount: 0,
        durationMs: 30000,
        mistakesCount: 0,
        createdAt: '2026-12-10T00:00:00Z',
        isSample: true,
      },
    ];
    const cred = computeCredibilityProfile(ATHLETE, sampleOnly);
    expect(cred.sessionsCount).toBe(0);
    expect(cred.cardOverall).toBeNull();
    expect(cred.credibilityScore).toBe(0);
    expect(cred.verifiedTier).toBe('new');
  });

  it('ranks verified strict high-form athletes with higher credibility score', () => {
    const realResults: StrictResultRecord[] = [
      {
        id: 'real-1',
        athleteId: ATHLETE.id,
        athleteName: ATHLETE.name,
        district: ATHLETE.district,
        sportId: 'squat',
        protocolId: 'proto_squat_depth',
        ruleMode: 'strict',
        validReps: 20,
        invalidReps: 2,
        unassessableCount: 0,
        durationMs: 38000,
        goalReps: 20,
        goalCompleted: true,
        mistakesCount: 2,
        createdAt: '2026-12-15T08:00:00Z',
        isSample: false,
      },
    ];
    const cred = computeCredibilityProfile(ATHLETE, realResults);
    expect(cred.verifiedTier).toBe('verified');
    expect(cred.strictReps).toBe(20);
    expect(cred.formRatio).toBe(91);
    expect(cred.credibilityScore).toBeGreaterThan(55);
  });

  it('computes honest before/after deltas only when at least 2 real sessions exist', () => {
    const oneSession: StrictResultRecord[] = [
      {
        id: 'r1',
        athleteId: ATHLETE.id,
        athleteName: ATHLETE.name,
        district: ATHLETE.district,
        sportId: 'squat',
        protocolId: 'proto_squat_depth',
        ruleMode: 'strict',
        validReps: 10,
        invalidReps: 5,
        unassessableCount: 0,
        durationMs: 42000,
        mistakesCount: 5,
        createdAt: '2026-12-10T08:00:00Z',
        isSample: false,
      },
    ];
    expect(computeBeforeAfterComparison(oneSession, 'squat')).toBeNull();

    const twoSessions: StrictResultRecord[] = [
      ...oneSession,
      {
        id: 'r2',
        athleteId: ATHLETE.id,
        athleteName: ATHLETE.name,
        district: ATHLETE.district,
        sportId: 'squat',
        protocolId: 'proto_squat_depth',
        ruleMode: 'strict',
        validReps: 18,
        invalidReps: 2,
        unassessableCount: 0,
        durationMs: 36000,
        mistakesCount: 2,
        createdAt: '2026-12-18T08:00:00Z',
        isSample: false,
      },
    ];
    const delta = computeBeforeAfterComparison(twoSessions, 'squat');
    expect(delta).not.toBeNull();
    expect(delta?.validRepsDelta).toBe(8);
    expect(delta?.accuracyDeltaPct).toBe(23);
    expect(delta?.mistakesDelta).toBe(-3);
    expect(delta?.improved).toBe(true);
  });

  it('builds one-tap WhatsApp URLs for trial outreach and saves/imports custom courses by share code', async () => {
    const waUrl = buildTrialInviteWhatsAppUrl({
      title: 'Batsmen Selection Trial',
      sportLabel: 'Cricket',
      district: 'Chennai',
      venue: 'Nehru Stadium Gate 2',
      destination: 'Central Metro Exit B',
      trialDate: '2026-12-25T07:00:00Z',
      message: 'Bring kit and arrive by 6:45 AM.',
    });
    expect(waUrl).toContain('https://wa.me/?text=');
    expect(decodeURIComponent(waUrl)).toContain('Nehru Stadium Gate 2');
    expect(decodeURIComponent(waUrl)).toContain('Central Metro Exit B');

    const saved = await saveCustomCourse({
      ownerId: ATHLETE.id,
      title: 'Morning Strength Plan',
      sportId: 'squat',
      difficulty: 'custom',
      coachNote: 'Keep chest up.',
      isShared: true,
      steps: [
        {
          id: 's1',
          sportId: 'squat',
          protocolId: 'proto_squat_depth',
          label: 'Squat',
          goalReps: 15,
          sets: 3,
          ruleMode: 'strict',
          notes: 'Full depth',
        },
      ],
    });
    expect(saved.ok).toBe(true);
    expect(saved.course?.shareCode).toMatch(/^TH-[A-Z0-9]{6}$/);

    const courseWa = buildCourseShareWhatsAppUrl(saved.course!);
    expect(decodeURIComponent(courseWa)).toContain(saved.course!.shareCode);

    const imported = await importCourseByShareCode(saved.course!.shareCode, 'friend-1');
    expect(imported.ok).toBe(true);
    expect(imported.course?.title).toContain('Imported');
  });

  it('scores Cricket batting & bowling drills accurately across thresholds', () => {
    expect(CRICKET_DRILLS.some((d) => d.category === 'batting')).toBe(true);
    expect(CRICKET_DRILLS.some((d) => d.category === 'bowling')).toBe(true);

    const ready = evaluateCricketDrill({
      drillId: 'target_box_bowling',
      completed: 24,
      successful: 21,
    });
    expect(ready.accuracy).toBe(88);
    expect(ready.status).toBe('Match Ready');
    expect(ready.statusColor).toBe('#22c55e');

    const needsWork = evaluateCricketDrill({
      drillId: 'shadow_batting',
      completed: 20,
      successful: 4,
    });
    expect(needsWork.accuracy).toBe(20);
    expect(needsWork.status).toBe('Needs Work');
    expect(needsWork.statusColor).toBe('#ef4444');
  });
});
