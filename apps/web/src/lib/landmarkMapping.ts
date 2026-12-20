import type { LandmarkFrame, LandmarkPoint, RecordingViewInfo } from '@thiran/contracts';

export interface FittedImageRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface MappedPoint {
  x: number;
  y: number;
  reliable: boolean;
}

const MIN_RELIABILITY_THRESHOLD = 0.35;

export function isLandmarkReliable(point: LandmarkPoint | undefined): boolean {
  if (!point) return false;
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return false;
  const vis = point.visibility ?? 1;
  const pres = point.presence ?? 1;
  return vis >= MIN_RELIABILITY_THRESHOLD && pres >= MIN_RELIABILITY_THRESHOLD;
}

export function shouldDrawBone(
  p1: LandmarkPoint | undefined,
  p2: LandmarkPoint | undefined
): boolean {
  return isLandmarkReliable(p1) && isLandmarkReliable(p2);
}

/**
 * Computes the rendered image rectangle inside a container, accounting for
 * 90/270-degree rotation and contain/cover object-fit scaling.
 */
export function computeFittedImageRect(
  containerWidth: number,
  containerHeight: number,
  sourceWidth: number,
  sourceHeight: number,
  objectFit: 'contain' | 'cover' = 'contain',
  rotationDeg: 0 | 90 | 180 | 270 = 0
): FittedImageRect {
  if (containerWidth <= 0 || containerHeight <= 0 || sourceWidth <= 0 || sourceHeight <= 0) {
    return { left: 0, top: 0, width: Math.max(0, containerWidth), height: Math.max(0, containerHeight) };
  }

  const rotated = rotationDeg === 90 || rotationDeg === 270;
  const effectiveSrcW = rotated ? sourceHeight : sourceWidth;
  const effectiveSrcH = rotated ? sourceWidth : sourceHeight;

  const containerAspect = containerWidth / containerHeight;
  const srcAspect = effectiveSrcW / effectiveSrcH;

  let width: number;
  let height: number;

  if (objectFit === 'contain') {
    if (srcAspect > containerAspect) {
      width = containerWidth;
      height = containerWidth / srcAspect;
    } else {
      height = containerHeight;
      width = containerHeight * srcAspect;
    }
  } else {
    if (srcAspect > containerAspect) {
      height = containerHeight;
      width = containerHeight * srcAspect;
    } else {
      width = containerWidth;
      height = containerWidth / srcAspect;
    }
  }

  const left = (containerWidth - width) / 2;
  const top = (containerHeight - height) / 2;

  return { left, top, width, height };
}

function rotateNormalizedPoint(
  nx: number,
  ny: number,
  rotationDeg: 0 | 90 | 180 | 270
): { x: number; y: number } {
  switch (rotationDeg) {
    case 90:
      return { x: 1 - ny, y: nx };
    case 180:
      return { x: 1 - nx, y: 1 - ny };
    case 270:
      return { x: ny, y: 1 - nx };
    default:
      return { x: nx, y: ny };
  }
}

/**
 * Maps a source-space landmark into container pixel coordinates.
 * Applies fitted rect offsets, rotation, and horizontal mirroring exactly once.
 */
export function mapLandmarkToContainer(
  point: LandmarkPoint,
  containerSize: { width: number; height: number },
  viewInfo: RecordingViewInfo
): MappedPoint {
  const reliable = isLandmarkReliable(point);
  const normX =
    point.coordinateSpace === 'pixel_image' && viewInfo.sourceWidth > 0
      ? point.x / viewInfo.sourceWidth
      : point.x;
  const normY =
    point.coordinateSpace === 'pixel_image' && viewInfo.sourceHeight > 0
      ? point.y / viewInfo.sourceHeight
      : point.y;

  const rotated = rotateNormalizedPoint(normX, normY, viewInfo.rotationDeg);
  const finalNormX = viewInfo.mirrored ? 1 - rotated.x : rotated.x;
  const rect = computeFittedImageRect(
    containerSize.width,
    containerSize.height,
    viewInfo.sourceWidth,
    viewInfo.sourceHeight,
    viewInfo.objectFit,
    viewInfo.rotationDeg
  );

  return {
    x: rect.left + finalNormX * rect.width,
    y: rect.top + rotated.y * rect.height,
    reliable,
  };
}

export function findNearestFrameByTime(
  frames: LandmarkFrame[],
  timeMs: number
): { frame: LandmarkFrame; index: number } | null {
  if (frames.length === 0) return null;
  let bestIdx = 0;
  let bestDiff = Math.abs(frames[0].timestampMs - timeMs);
  for (let i = 1; i < frames.length; i += 1) {
    const diff = Math.abs(frames[i].timestampMs - timeMs);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  return { frame: frames[bestIdx], index: bestIdx };
}

/**
 * Display-only pose interpolation across short valid intervals.
 * Never alters raw evidence timestamps or measurements.
 */
export function interpolateWorldLandmarksDisplayOnly(
  frameA: LandmarkFrame,
  frameB: LandmarkFrame,
  alpha: number
): LandmarkPoint[] {
  const clamped = Math.max(0, Math.min(1, alpha));
  const wA = frameA.worldLandmarks ?? [];
  const wB = frameB.worldLandmarks ?? [];
  const mapB = new Map(wB.map((pt) => [pt.name, pt]));

  return wA.map((ptA) => {
    const ptB = mapB.get(ptA.name);
    if (!ptB || !isLandmarkReliable(ptA) || !isLandmarkReliable(ptB)) {
      return ptA;
    }
    return {
      ...ptA,
      x: ptA.x + (ptB.x - ptA.x) * clamped,
      y: ptA.y + (ptB.y - ptA.y) * clamped,
      z: (ptA.z ?? 0) + ((ptB.z ?? 0) - (ptA.z ?? 0)) * clamped,
      provenance: 'visual_interpolation',
    };
  });
}


