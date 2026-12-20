import * as THREE from 'three';
import type { LandmarkFrame, LandmarkPoint } from '@thiran/contracts';
import { isLandmarkReliable } from './landmarkMapping';

export interface SessionWorldReference {
  centerX: number;
  centerY: number;
  centerZ: number;
  scale: number;
}

/**
 * Computes one stable center and display scale from the session's standing/largest
 * reliable frames so the 3D camera never jumps or reframes as the athlete moves.
 */
export function computeSessionReference(frames: LandmarkFrame[]): SessionWorldReference {
  const candidates = frames
    .filter((f) => f.worldLandmarks && f.worldLandmarks.length > 0)
    .slice(0, 16);

  if (candidates.length === 0) {
    return { centerX: 0, centerY: 0, centerZ: 0, scale: 1.25 };
  }

  let bestFrame = candidates[0];
  let bestSpan = 0;

  for (const frame of candidates) {
    const pts = (frame.worldLandmarks ?? []).filter(isLandmarkReliable);
    if (pts.length === 0) continue;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const pt of pts) {
      minY = Math.min(minY, pt.y);
      maxY = Math.max(maxY, pt.y);
    }
    const span = maxY - minY;
    if (span > bestSpan) {
      bestSpan = span;
      bestFrame = frame;
    }
  }

  const points = (bestFrame.worldLandmarks ?? []).filter(isLandmarkReliable);
  if (points.length === 0) {
    return { centerX: 0, centerY: 0, centerZ: 0, scale: 1.25 };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let sumZ = 0;

  for (const pt of points) {
    minX = Math.min(minX, pt.x);
    maxX = Math.max(maxX, pt.x);
    minY = Math.min(minY, pt.y);
    maxY = Math.max(maxY, pt.y);
    sumZ += pt.z ?? 0;
  }

  const heightSpan = Math.max(0.85, maxY - minY);
  const targetDisplayHeight = 1.62;
  const scale = Math.max(0.9, Math.min(1.55, targetDisplayHeight / heightSpan));

  return {
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
    centerZ: sumZ / points.length,
    scale,
  };
}

/**
 * Single centralized transform from Member 2 world_meters convention:
 *   source +x = subject right / viewer right -> Three.js +X
 *   source +y = downward (camera Y-down)     -> Three.js -Y (so Y-up in 3D!)
 *   source +z = away from camera             -> Three.js -Z
 */
export function worldLandmarkToThree(
  point: LandmarkPoint,
  ref: SessionWorldReference
): [number, number, number] {
  const x = (point.x - ref.centerX) * ref.scale;
  const y = -(point.y - ref.centerY) * ref.scale;
  const z = -((point.z ?? 0) - ref.centerZ) * ref.scale;
  return [x, y, z];
}

export interface CylinderTransformResult {
  midpoint: [number, number, number];
  quaternion: [number, number, number, number];
  length: number;
}

const UP_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * Computes midpoint, quaternion rotating local +Y onto (b - a), and segment length
 * for a neutral cylinder bone connector.
 */
export function computeCylinderTransform(
  a: [number, number, number],
  b: [number, number, number]
): CylinderTransformResult {
  const vA = new THREE.Vector3(a[0], a[1], a[2]);
  const vB = new THREE.Vector3(b[0], b[1], b[2]);
  const dir = new THREE.Vector3().subVectors(vB, vA);
  const length = Math.max(0.001, dir.length());
  const midpoint: [number, number, number] = [
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
    (a[2] + b[2]) / 2,
  ];

  const quat = new THREE.Quaternion();
  if (length > 0.001) {
    quat.setFromUnitVectors(UP_AXIS, dir.clone().normalize());
  }

  return {
    midpoint,
    quaternion: [quat.x, quat.y, quat.z, quat.w],
    length,
  };
}

export { interpolateWorldLandmarksDisplayOnly } from './landmarkMapping';

