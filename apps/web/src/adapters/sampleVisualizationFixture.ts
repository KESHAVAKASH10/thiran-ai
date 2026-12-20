import type {
  LandmarkFrame,
  LandmarkPoint,
  VisualizationEvidenceMarker,
  VisualizationSessionPayload,
} from '@thiran/contracts';
import { getFramesForProtocol, createSampleReceipt } from './sampleData';

function toWorldLandmarks(landmarks: LandmarkPoint[]): LandmarkPoint[] {
  // Member 2 world convention: meters centered near pelvis, +x right, +y down, +z away from camera
  return landmarks.map((pt) => ({
    ...pt,
    id: pt.name,
    x: Number(((pt.x - 0.5) * 1.65).toFixed(4)),
    y: Number(((pt.y - 0.56) * 1.65).toFixed(4)),
    z: Number(((pt.z ?? 0) * 1.2).toFixed(4)),
    coordinateSpace: 'world_meters',
    provenance: pt.provenance ?? 'model_estimate',
    presence: pt.presence ?? pt.visibility ?? 0.96,
  }));
}

function enrichFrame(
  frame: LandmarkFrame,
  index: number,
  options?: { injectMissingInterval?: boolean }
): LandmarkFrame {
  const isMissingGap = Boolean(options?.injectMissingInterval && index >= 9 && index <= 11);
  const landmarks: LandmarkPoint[] = frame.landmarks.map((pt) => {
    const occluded = isMissingGap && (pt.name === 'left_ankle' || pt.name === 'left_knee');
    return {
      ...pt,
      id: pt.name,
      coordinateSpace: 'normalized_image',
      provenance: isMissingGap ? 'visual_interpolation' : 'filtered_estimate',
      visibility: occluded ? 0.12 : (pt.visibility ?? 0.96),
      presence: occluded ? 0.15 : (pt.presence ?? 0.97),
    };
  });

  return {
    ...frame,
    sourceWidth: 960,
    sourceHeight: 720,
    landmarks,
    worldLandmarks: toWorldLandmarks(landmarks),
  };
}

export function createSampleVisualizationFixture(
  sportId = 'sprint',
  protocolId = 'proto_sprint_drive',
  options?: { includeMissingGap?: boolean; includeWorldLandmarks?: boolean }
): VisualizationSessionPayload {
  const includeGap = options?.includeMissingGap ?? false;
  const includeWorld = options?.includeWorldLandmarks ?? true;
  const receipt = createSampleReceipt(sportId, protocolId);
  const rawFrames = getFramesForProtocol(protocolId);
  const frames = rawFrames.map((f, idx) => {
    const enriched = enrichFrame(f, idx, { injectMissingInterval: includeGap });
    return includeWorld ? enriched : { ...enriched, worldLandmarks: undefined };
  });

  const evidenceMarkers: VisualizationEvidenceMarker[] = receipt.timeline.map((marker, idx) => {
    const matchingObs = receipt.observations[idx] ?? receipt.observations[0];
    return {
      id: marker.id,
      startMs: Math.max(0, marker.timestampMs - 250),
      endMs: Math.min(receipt.durationMs, marker.timestampMs + 350),
      timestampMs: marker.timestampMs,
      status: (marker.status === 'good' ? 'good' : 'attention') as 'good' | 'attention',
      reasonCode: receipt.reasonCodes[0] ?? 'READY_OK',
      phaseKey: marker.phaseKey,
      fallbackLabel: marker.fallbackLabel,
      summaryKey: matchingObs?.summaryKey ?? receipt.summaryKey,
      fallbackSummary: matchingObs?.fallbackSummary ?? receipt.fallbackSummary,
      jointFocus: matchingObs?.jointFocus,
    };
  });

  if (includeGap) {
    evidenceMarkers.splice(1, 0, {
      id: 'tl-gap-occlusion',
      startMs: 1400,
      endMs: 1750,
      timestampMs: 1565,
      status: 'insufficient',
      reasonCode: 'PARTIAL_OCCLUSION',
      phaseKey: 'viz.insufficientInterval',
      fallbackLabel: 'Partial occlusion gap',
      summaryKey: 'reasons.PARTIAL_OCCLUSION',
      fallbackSummary: 'Lower-leg landmark occluded briefly; bone connector hidden cleanly.',
      jointFocus: ['left_knee', 'left_ankle'],
    });
  }

  return {
    sessionId: receipt.sessionId,
    source: 'sample',
    sportId,
    protocolId,
    durationMs: receipt.durationMs,
    viewInfo: {
      sourceWidth: 960,
      sourceHeight: 720,
      rotationDeg: 0,
      mirrored: false,
      objectFit: 'contain',
    },
    calibration: {
      unit: 'degrees',
      calibrated: true,
      referenceHeightMeters: 1.68,
    },
    frames,
    hasWorldLandmarks: includeWorld,
    evidenceMarkers,
    mediaPermitted: false,
  };
}
