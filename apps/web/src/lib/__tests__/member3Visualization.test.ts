import { describe, expect, it } from 'vitest';
import type { LandmarkPoint, RecordingViewInfo } from '@thiran/contracts';
import {
  computeFittedImageRect,
  findNearestFrameByTime,
  isLandmarkReliable,
  mapLandmarkToContainer,
  shouldDrawBone,
} from '@/lib/landmarkMapping';
import {
  computeCylinderTransform,
  computeSessionReference,
  worldLandmarkToThree,
} from '@/lib/worldTransform';
import {
  buildAssessHandoffUrl,
  clampCameraInsideRoom,
  clampRectInsideRoom,
  DEFAULT_SAMPLE_ROOM,
  detectPlannerOverlaps,
  plannerPointToThree,
  threePointToPlanner,
  validateRoomDimensions,
} from '@/lib/spacePlanner';
import { buildSkillMapGraph, resolveSkillNodeById } from '@/lib/skillMap';
import { contentCatalogAdapter } from '@/adapters/contentCatalogAdapter';
import { createSampleVisualizationFixture } from '@/adapters/sampleVisualizationFixture';

describe('Member 3 Visualization Pure Engines', () => {
  it('maps landmarks accurately across landscape, portrait letterbox, rotation, and mirror', () => {
    // Letterboxed portrait video (720x1280) inside wide landscape container (800x400)
    const rect = computeFittedImageRect(800, 400, 720, 1280, 'contain', 0);
    expect(rect.height).toBe(400);
    expect(rect.width).toBeCloseTo(225, 1);
    expect(rect.left).toBeCloseTo((800 - 225) / 2, 1);
    expect(rect.top).toBe(0);

    const viewPortrait: RecordingViewInfo = {
      sourceWidth: 720,
      sourceHeight: 1280,
      rotationDeg: 0,
      mirrored: false,
      objectFit: 'contain',
    };
    const centerPt: LandmarkPoint = { name: 'nose', x: 0.5, y: 0.5, visibility: 0.99 };
    const mappedCenter = mapLandmarkToContainer(centerPt, { width: 800, height: 400 }, viewPortrait);
    expect(mappedCenter.x).toBeCloseTo(400, 1);
    expect(mappedCenter.y).toBeCloseTo(200, 1);

    // Horizontal mirroring flips x inside the fitted image rect exactly once
    const leftEdgePt: LandmarkPoint = { name: 'left_wrist', x: 0.2, y: 0.25, visibility: 0.95 };
    const unmirrored = mapLandmarkToContainer(leftEdgePt, { width: 800, height: 400 }, viewPortrait);
    const mirrored = mapLandmarkToContainer(
      leftEdgePt,
      { width: 800, height: 400 },
      { ...viewPortrait, mirrored: true }
    );
    expect(unmirrored.x).toBeCloseTo(rect.left + 0.2 * rect.width, 1);
    expect(mirrored.x).toBeCloseTo(rect.left + 0.8 * rect.width, 1);

    // 90-degree rotated landscape video into portrait rect
    const rotatedRect = computeFittedImageRect(400, 600, 1280, 720, 'contain', 90);
    expect(rotatedRect.height).toBe(600);
    expect(rotatedRect.width).toBeCloseTo(337.5, 1);
  });

  it('hides bones when endpoints are missing or unreliable and handles missing world depth', () => {
    const good: LandmarkPoint = { name: 'left_hip', x: 0.4, y: 0.5, visibility: 0.95, presence: 0.95 };
    const occluded: LandmarkPoint = { name: 'left_knee', x: 0.45, y: 0.65, visibility: 0.12, presence: 0.15 };

    expect(isLandmarkReliable(good)).toBe(true);
    expect(isLandmarkReliable(occluded)).toBe(false);
    expect(shouldDrawBone(good, occluded)).toBe(false);
    expect(shouldDrawBone(good, good)).toBe(true);

    const noDepthFixture = createSampleVisualizationFixture('sprint', 'proto_sprint_drive', {
      includeWorldLandmarks: false,
    });
    expect(noDepthFixture.hasWorldLandmarks).toBe(false);
    expect(noDepthFixture.frames[0].worldLandmarks).toBeUndefined();
    // Default sample playback keeps both legs reliable across all frames
    expect(noDepthFixture.frames.every((f) => f.landmarks.every((pt) => isLandmarkReliable(pt)))).toBe(true);

    // Explicit occlusion mode still simulates partial occlusion cleanly
    const occlusionFixture = createSampleVisualizationFixture('sprint', 'proto_sprint_drive', {
      includeMissingGap: true,
    });
    expect(occlusionFixture.evidenceMarkers.some((m) => m.status === 'insufficient')).toBe(true);
  });

  it('transforms world landmarks to Three.js Y-up space with consistent session reference and bone cylinders', () => {
    const fixture = createSampleVisualizationFixture('squat', 'proto_squat_depth');
    const ref = computeSessionReference(fixture.frames);
    expect(ref.scale).toBeGreaterThan(0);

    const headHigher: LandmarkPoint = { name: 'nose', x: 0, y: -0.4, z: 0.1, visibility: 0.99 };
    const ankleLower: LandmarkPoint = { name: 'left_ankle', x: 0, y: 0.5, z: -0.1, visibility: 0.99 };
    const pHead = worldLandmarkToThree(headHigher, ref);
    const pAnkle = worldLandmarkToThree(ankleLower, ref);
    // Camera Y-down (-0.4 higher than 0.5) must invert to Three.js Y-up
    expect(pHead[1]).toBeGreaterThan(pAnkle[1]);

    const cyl = computeCylinderTransform([0, 0, 0], [0, 2, 0]);
    expect(cyl.midpoint).toEqual([0, 1, 0]);
    expect(cyl.length).toBeCloseTo(2, 4);
  });

  it('finds nearest frame by timestamp accurately', () => {
    const fixture = createSampleVisualizationFixture('sprint', 'proto_sprint_drive');
    const res = findNearestFrameByTime(fixture.frames, 1550);
    expect(res).not.toBeNull();
    expect(Math.abs(res!.frame.timestampMs - 1550)).toBeLessThan(150);
  });

  it('validates planner room boundaries, overlaps, coordinate round-trips, and Assess handoff URL', () => {
    const invalid = validateRoomDimensions({ widthM: -1, lengthM: 0.5 });
    expect(invalid.valid).toBe(false);
    expect(invalid.widthM).toBeGreaterThanOrEqual(2);

    const clampedRect = clampRectInsideRoom(
      { id: 'z', label: 'Zone', xM: 9, yM: 9, widthM: 2, lengthM: 2 },
      { widthM: 5, lengthM: 4 }
    );
    expect(clampedRect.xM).toBe(3);
    expect(clampedRect.yM).toBe(2);

    const clampedCam = clampCameraInsideRoom({ xM: -2, yM: 10, yawDeg: 450, fovDeg: 140 }, { widthM: 5, lengthM: 4 });
    expect(clampedCam.xM).toBe(0.15);
    expect(clampedCam.yM).toBe(3.85);
    expect(clampedCam.yawDeg).toBe(90);
    expect(clampedCam.fovDeg).toBe(100);

    const overlappingState = {
      ...DEFAULT_SAMPLE_ROOM,
      obstacles: [{ id: 'obs-1', label: 'Table', xM: 2.6, yM: 1.2, widthM: 1, lengthM: 1 }],
    };
    const report = detectPlannerOverlaps(overlappingState);
    expect(report.hasOverlap).toBe(true);
    expect(report.overlappingObstacleIds).toEqual(['obs-1']);

    // 2D <-> 3D coordinate round trip
    const threePt = plannerPointToThree(1.25, 2.75, { widthM: 5, lengthM: 4 });
    const roundTrip = threePointToPlanner(threePt[0], threePt[2], { widthM: 5, lengthM: 4 });
    expect(roundTrip.xM).toBeCloseTo(1.25, 2);
    expect(roundTrip.yM).toBeCloseTo(2.75, 2);

    const handoff = buildAssessHandoffUrl(DEFAULT_SAMPLE_ROOM);
    expect(handoff).toBe('/assess?sport=squat&protocol=proto_squat_depth');
  });

  it('builds Skill Map from catalog and handles unknown catalog IDs safely', () => {
    const graph = buildSkillMapGraph(contentCatalogAdapter);
    expect(graph.nodes.length).toBeGreaterThan(5);
    expect(graph.edges.some((e) => e.fallbackRelation === 'uses skill')).toBe(true);
    expect(graph.edges.some((e) => e.fallbackRelation === 'explore lesson')).toBe(true);

    expect(resolveSkillNodeById(graph, 'sport:squat')).not.toBeNull();
    expect(resolveSkillNodeById(graph, 'sport:non_existent_id')).toBeNull();
  });
});

