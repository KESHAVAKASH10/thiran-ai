import type { LandmarkFrame } from '@thiran/contracts';

export type IntegrityFlagCode =
  | 'SINGLE_PERSON_OK'
  | 'NO_PERSON_DETECTED'
  | 'MULTIPLE_PEOPLE_DETECTED'
  | 'TIMESTAMPS_OK'
  | 'TIMESTAMP_ANOMALY'
  | 'VISIBILITY_OK'
  | 'LONG_OCCLUSION_GAP'
  | 'CALIBRATION_OK'
  | 'CALIBRATION_REQUIRED';

export interface IntegrityFlag {
  code: IntegrityFlagCode;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export interface CalibrationConfig {
  /** Known physical height of the reference marker (cone, wall tape, stick) in centimetres. */
  knownHeightCm: number;
  /** Measured pixel height of that marker in the camera frame. */
  markerPixelHeight: number;
}

export interface IntegrityReport {
  score: number; // 0..100
  passed: boolean;
  subjectCountObserved: number;
  longestGapMs: number;
  timestampAnomalies: number;
  pixelsPerCm: number | null;
  calibratedJumpCm: number | null;
  flags: IntegrityFlag[];
  checkedAt: string;
}

export interface IntegrityCheckInput {
  frames: LandmarkFrame[];
  /** Number of detected people in the live frame (defaults to 1 when landmarks exist in sample mode). */
  subjectCount?: number;
  /** Optional known-height calibration marker for jump/height centimetre conversion. */
  calibration?: CalibrationConfig | null;
  /** Required for height/jump protocols such as vertical_jump or flamingo. */
  requireCalibration?: boolean;
  /** Maximum allowed gap without valid visible pose landmarks (default 1500ms). */
  maxVisibilityGapMs?: number;
  /** Maximum allowed forward timestamp jump before flagging suspicious seek/splice (default 2000ms). */
  maxTimestampStepMs?: number;
}

export function pixelsToCentimeters(
  pixelDisplacement: number,
  calibration?: CalibrationConfig | null
): number | null {
  if (
    !calibration ||
    !Number.isFinite(calibration.knownHeightCm) ||
    !Number.isFinite(calibration.markerPixelHeight) ||
    calibration.knownHeightCm <= 0 ||
    calibration.markerPixelHeight <= 0
  ) {
    return null;
  }
  const pxPerCm = calibration.markerPixelHeight / calibration.knownHeightCm;
  if (pxPerCm <= 0) return null;
  return Math.round((Math.abs(pixelDisplacement) / pxPerCm) * 10) / 10;
}

function isFrameVisible(frame: LandmarkFrame): boolean {
  if (!frame.landmarks || frame.landmarks.length === 0) return false;
  const visibleCount = frame.landmarks.filter((p) => (p.visibility ?? 0.9) >= 0.45).length;
  return visibleCount >= Math.min(4, frame.landmarks.length);
}

/**
 * Pure anti-cheating & integrity validator usable for BOTH real camera/video inputs
 * and sample fixture inputs.
 */
export function evaluateAssessmentIntegrity(input: IntegrityCheckInput): IntegrityReport {
  const {
    frames,
    calibration = null,
    requireCalibration = false,
    maxVisibilityGapMs = 1500,
    maxTimestampStepMs = 2000,
  } = input;

  const flags: IntegrityFlag[] = [];
  let penalty = 0;

  // 1. Single-person check
  const observedPeople =
    typeof input.subjectCount === 'number'
      ? input.subjectCount
      : frames.some(isFrameVisible)
        ? 1
        : 0;

  if (observedPeople === 1) {
    flags.push({
      code: 'SINGLE_PERSON_OK',
      status: 'pass',
      detail: 'Exactly 1 athlete detected inside frame.',
    });
  } else if (observedPeople === 0) {
    penalty += 35;
    flags.push({
      code: 'NO_PERSON_DETECTED',
      status: 'fail',
      detail: 'No athlete detected in frame — keep full body visible.',
    });
  } else {
    penalty += 40;
    flags.push({
      code: 'MULTIPLE_PEOPLE_DETECTED',
      status: 'fail',
      detail: `${observedPeople} people detected in frame — ensure only 1 athlete performs the test.`,
    });
  }

  // 2. Monotonic timestamp integrity check
  let timestampAnomalies = 0;
  for (let i = 1; i < frames.length; i++) {
    const prev = frames[i - 1].timestampMs;
    const curr = frames[i].timestampMs;
    if (curr <= prev || curr - prev > maxTimestampStepMs) {
      timestampAnomalies += 1;
    }
  }
  if (timestampAnomalies === 0) {
    flags.push({
      code: 'TIMESTAMPS_OK',
      status: 'pass',
      detail: `Monotonic frame timestamps verified across ${frames.length} frames.`,
    });
  } else {
    penalty += Math.min(30, timestampAnomalies * 15);
    flags.push({
      code: 'TIMESTAMP_ANOMALY',
      status: 'warn',
      detail: `${timestampAnomalies} suspicious timestamp gap/rewind event(s) flagged.`,
    });
  }

  // 3. Long pose-visibility stretch / occlusion check
  let longestGapMs = 0;
  let lastVisibleTs: number | null = null;
  for (const frame of frames) {
    if (isFrameVisible(frame)) {
      if (lastVisibleTs !== null) {
        longestGapMs = Math.max(longestGapMs, frame.timestampMs - lastVisibleTs);
      }
      lastVisibleTs = frame.timestampMs;
    } else if (lastVisibleTs !== null) {
      longestGapMs = Math.max(longestGapMs, frame.timestampMs - lastVisibleTs);
    }
  }

  if (longestGapMs <= maxVisibilityGapMs) {
    flags.push({
      code: 'VISIBILITY_OK',
      status: 'pass',
      detail: `Pose remained visible continuously (longest gap ${Math.round(longestGapMs)} ms).`,
    });
  } else {
    penalty += 25;
    flags.push({
      code: 'LONG_OCCLUSION_GAP',
      status: 'fail',
      detail: `Pose was not visible for ${(longestGapMs / 1000).toFixed(1)}s (limit ${(maxVisibilityGapMs / 1000).toFixed(1)}s).`,
    });
  }

  // 4. Calibration object check (converts pixel displacement to real cm)
  const pixelsPerCm =
    calibration && calibration.knownHeightCm > 0 && calibration.markerPixelHeight > 0
      ? Math.round((calibration.markerPixelHeight / calibration.knownHeightCm) * 100) / 100
      : null;

  let calibratedJumpCm: number | null = null;
  if (pixelsPerCm !== null && frames.length >= 2) {
    const hipYs = frames
      .map((f) => {
        const lh = f.landmarks.find((p) => p.name === 'left_hip');
        const rh = f.landmarks.find((p) => p.name === 'right_hip');
        if (!lh && !rh) return null;
        const avgY = ((lh?.y ?? rh!.y) + (rh?.y ?? lh!.y)) / 2;
        const frameH = f.sourceHeight ?? 480;
        return avgY * frameH;
      })
      .filter((v): v is number => v !== null);
    if (hipYs.length >= 2) {
      const spanPx = Math.max(...hipYs) - Math.min(...hipYs);
      calibratedJumpCm = pixelsToCentimeters(spanPx, calibration);
    }
  }

  if (pixelsPerCm !== null) {
    flags.push({
      code: 'CALIBRATION_OK',
      status: 'pass',
      detail: `Calibrated at ${pixelsPerCm} px/cm using ${calibration!.knownHeightCm} cm marker.`,
    });
  } else if (requireCalibration) {
    penalty += 15;
    flags.push({
      code: 'CALIBRATION_REQUIRED',
      status: 'warn',
      detail: 'Add a known-height reference marker (e.g. 100 cm cone/tape) for centimetre accuracy.',
    });
  }

  const score = Math.max(0, Math.min(100, 100 - penalty));
  const hasHardFail = flags.some((f) => f.status === 'fail');

  return {
    score,
    passed: !hasHardFail && score >= 70,
    subjectCountObserved: observedPeople,
    longestGapMs,
    timestampAnomalies,
    pixelsPerCm,
    calibratedJumpCm,
    flags,
    checkedAt: new Date().toISOString(),
  };
}
