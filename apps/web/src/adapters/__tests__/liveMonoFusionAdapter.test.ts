import { describe, expect, it } from 'vitest';
import { MonoFusion, exerciseProtocol, type PoseObservation } from '@thiran/monofusion';
import {
  mapMonoFusionPoseToFrame,
  mapMonoFusionReason,
  smoothPoseFrame,
  sportIdToExerciseKind,
} from '@/adapters/liveVisionAdapter';

function buildBlazePoseStandingOrSquat(hipY: number, kneeY: number): PoseObservation {
  const pts = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
    visibility: 0.96,
    presence: 0.96,
  }));
  // Nose, shoulders, elbows, wrists
  pts[0] = { x: 0.5, y: 0.22, z: 0, visibility: 0.98, presence: 0.98 };
  pts[11] = { x: 0.45, y: 0.34, z: -0.05, visibility: 0.98, presence: 0.98 };
  pts[12] = { x: 0.55, y: 0.34, z: 0.05, visibility: 0.98, presence: 0.98 };
  pts[13] = { x: 0.43, y: 0.45, z: -0.05, visibility: 0.96, presence: 0.96 };
  pts[14] = { x: 0.57, y: 0.45, z: 0.05, visibility: 0.96, presence: 0.96 };
  pts[15] = { x: 0.44, y: 0.54, z: -0.05, visibility: 0.95, presence: 0.95 };
  pts[16] = { x: 0.56, y: 0.54, z: 0.05, visibility: 0.95, presence: 0.95 };
  // Hips, knees, ankles (symmetric standing -> deep squat -> standing)
  pts[23] = { x: 0.47, y: hipY, z: -0.04, visibility: 0.98, presence: 0.98 };
  pts[24] = { x: 0.53, y: hipY, z: 0.04, visibility: 0.98, presence: 0.98 };
  pts[25] = { x: 0.47, y: kneeY, z: -0.04, visibility: 0.97, presence: 0.97 };
  pts[26] = { x: 0.53, y: kneeY, z: 0.04, visibility: 0.97, presence: 0.97 };
  pts[27] = { x: 0.47, y: 0.88, z: -0.04, visibility: 0.97, presence: 0.97 };
  pts[28] = { x: 0.53, y: 0.88, z: 0.04, visibility: 0.97, presence: 0.97 };

  return {
    frameId: 'test-frame',
    timestampMs: 0,
    width: 640,
    height: 480,
    landmarks: pts,
    worldLandmarks: pts,
    subjectCount: 1,
    source: 'synthetic',
    modelVersion: 'synthetic-test',
  };
}

describe('MonoFusion Live Engine Integration', () => {
  it('maps Thiran sport IDs, MonoFusion reason codes, and 33-joint BlazePose landmarks cleanly', () => {
    expect(sportIdToExerciseKind('squat')).toBe('squat');
    expect(sportIdToExerciseKind('pushup')).toBe('pushup');
    expect(sportIdToExerciseKind('pullup')).toBe('pullup');
    expect(sportIdToExerciseKind('vertical_jump')).toBe('verticaljump');
    expect(sportIdToExerciseKind('sprint')).toBe('running');

    expect(mapMonoFusionReason('LOW_LIGHT')).toBe('IMPROVE_LIGHTING');
    expect(mapMonoFusionReason('CAMERA_UNSTABLE')).toBe('STABILIZE_CAMERA');
    expect(mapMonoFusionReason('SUBJECT_LOST')).toBe('MOVE_INTO_FRAME');

    const pose = buildBlazePoseStandingOrSquat(0.55, 0.72);
    const frame = mapMonoFusionPoseToFrame(pose);
    expect(frame.landmarks).toHaveLength(13);
    expect(frame.worldLandmarks).toHaveLength(13);
    expect(frame.landmarks.find((p) => p.name === 'left_hip')?.y).toBeCloseTo(0.55, 2);
  });

  it('counts natural simpleMode squat and running reps smoothly without strict occlusion drops', () => {
    const video = document.createElement('video');
    const engine = new MonoFusion(video, exerciseProtocol('squat', { simpleMode: true }), {
      exercise: 'squat',
      exerciseOptions: { simpleMode: true },
    });
    engine.startSynthetic();

    // Even if far-side leg has low visibility (side-profile camera), best visible side counts cleanly!
    const pushFrame = (ts: number, hipY: number, kneeY: number, kneeX = 0.47) => {
      const pose = buildBlazePoseStandingOrSquat(hipY, kneeY);
      pose.timestampMs = ts;
      pose.landmarks[25].x = kneeX;
      // Hide far-side (right) leg to verify best-visible-side simpleMode resilience
      pose.landmarks[24].visibility = 0.1;
      pose.landmarks[26].visibility = 0.1;
      pose.landmarks[28].visibility = 0.1;
      engine.processObservation(pose);
    };

    // Standing (0ms), bend to ~110 deg knee (200ms), return standing (450ms)
    pushFrame(100, 0.50, 0.70, 0.47);
    pushFrame(250, 0.65, 0.70, 0.60);
    pushFrame(450, 0.50, 0.70, 0.47);

    expect(engine.exercise?.validCount).toBe(1);
    expect(engine.exercise?.invalidCount).toBe(0);

    // Shallow squat mistake (~130.5 deg knee: starts bend <134 without reaching <=124 depth)
    pushFrame(700, 0.52, 0.70, 0.53);
    pushFrame(950, 0.50, 0.70, 0.47);
    expect(engine.exercise?.invalidCount).toBe(1);
    expect(engine.exercise?.getEvents().at(-1)?.reasonCodes).toContain('SQUAT_DEPTH_NOT_REACHED');

    // smoothPoseFrame dampens depth tremor cleanly without snapping
    const f1 = mapMonoFusionPoseToFrame(buildBlazePoseStandingOrSquat(0.5, 0.7));
    const noisy = buildBlazePoseStandingOrSquat(0.5, 0.7);
    noisy.worldLandmarks![0].z = 0.8; // sudden depth spike
    const f2 = smoothPoseFrame(f1, mapMonoFusionPoseToFrame(noisy));
    expect(Math.abs((f2.worldLandmarks?.[0].z ?? 0) - (f1.worldLandmarks?.[0].z ?? 0))).toBeLessThan(0.15);

    engine.dispose();
  });
});
