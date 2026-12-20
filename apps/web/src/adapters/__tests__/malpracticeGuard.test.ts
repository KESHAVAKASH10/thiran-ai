import { describe, expect, it } from 'vitest';
import {
  MalpracticeConfirmationTracker,
  evaluateMalpracticeDetections,
  getMalpracticeAlertText,
} from '../malpracticeGuard';

describe('MediaPipe Electronic Device & Malpractice Guard', () => {
  it('passes a clean single-person frame with no electronic devices', () => {
    const res = evaluateMalpracticeDetections([{ categoryName: 'person', score: 0.92 }]);
    expect(res.clean).toBe(true);
    expect(res.personCount).toBe(1);
    expect(res.violation).toBeNull();
  });

  it('flags mobile phone showing a person as SCREEN_SPOOF_SUSPECTED', () => {
    const res = evaluateMalpracticeDetections([
      { categoryName: 'person', score: 0.89 },
      { categoryName: 'cell phone', score: 0.82 },
    ]);
    expect(res.clean).toBe(false);
    expect(res.violation?.code).toBe('SCREEN_SPOOF_SUSPECTED');
    expect(res.violation?.messageEn).toMatch(/Malpractice detected/i);
    expect(res.violation?.messageEn).toMatch(/Mobile phone/i);
    expect(getMalpracticeAlertText(res.violation!, 'ta')).toMatch(/விதிமீறல்/);
  });

  it('flags laptop, tv, and remote devices even when no person is counted', () => {
    for (const dev of ['laptop', 'tv', 'remote']) {
      const res = evaluateMalpracticeDetections([{ categoryName: dev, score: 0.75 }]);
      expect(res.clean).toBe(false);
      expect(res.violation?.code).toBe('ELECTRONIC_DEVICE_DETECTED');
      expect(res.violation?.deviceCategory).toBe(dev);
    }
  });

  it('flags multiple people in the camera frame', () => {
    const res = evaluateMalpracticeDetections([
      { categoryName: 'person', score: 0.91 },
      { categoryName: 'person', score: 0.84 },
    ]);
    expect(res.clean).toBe(false);
    expect(res.violation?.code).toBe('MULTIPLE_PERSONS_DETECTED');
    expect(res.personCount).toBe(2);
  });

  it('ignores low-confidence background noise below threshold', () => {
    const res = evaluateMalpracticeDetections([
      { categoryName: 'person', score: 0.88 },
      { categoryName: 'cell phone', score: 0.21 },
    ]);
    expect(res.clean).toBe(true);
    expect(res.violation).toBeNull();
  });

  it('requires consecutive hits to avoid single-frame flicker false positives', () => {
    const tracker = new MalpracticeConfirmationTracker(2);
    const bad = evaluateMalpracticeDetections([{ categoryName: 'cell phone', score: 0.86 }]);
    const clean = evaluateMalpracticeDetections([{ categoryName: 'person', score: 0.9 }]);

    // 1st hit warns internally without stopping test yet
    expect(tracker.update(bad)).toBeNull();
    // Clean frame resets streak
    expect(tracker.update(clean)).toBeNull();
    expect(tracker.currentStreak).toBe(0);

    // Two consecutive hits immediately stop the test
    expect(tracker.update(bad)).toBeNull();
    const confirmed = tracker.update(bad);
    expect(confirmed).not.toBeNull();
    expect(confirmed?.code).toBe('ELECTRONIC_DEVICE_DETECTED');
  });
});
