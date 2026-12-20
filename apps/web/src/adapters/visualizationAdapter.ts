import type {
  EvidenceReceipt,
  LandmarkFrame,
  VisualizationEvidenceMarker,
  VisualizationSessionPayload,
} from '@thiran/contracts';
import { createSampleVisualizationFixture } from './sampleVisualizationFixture';

/**
 * Single boundary adapting Member 2's EvidenceReceipt and live frames into
 * Member 3's read-only VisualizationSessionPayload.
 */
export function adaptReceiptToVisualization(
  receipt: EvidenceReceipt | null,
  fallbackSportId: string,
  fallbackProtocolId: string,
  options?: {
    source?: 'sample' | 'live';
    mirrored?: boolean;
    mediaUrl?: string;
    mediaPermitted?: boolean;
    liveFrame?: LandmarkFrame;
  }
): VisualizationSessionPayload {
  if (!receipt) {
    const sample = createSampleVisualizationFixture(fallbackSportId, fallbackProtocolId);
    if (options?.source === 'live' && options.liveFrame) {
      return {
        ...sample,
        sessionId: `live-${fallbackSportId}`,
        source: 'live',
        viewInfo: {
          ...sample.viewInfo,
          mirrored: Boolean(options.mirrored),
        },
        frames: [options.liveFrame],
        hasWorldLandmarks: Boolean(options.liveFrame.worldLandmarks?.length),
        evidenceMarkers: [
          {
            id: 'live-pending',
            startMs: 0,
            endMs: sample.durationMs,
            timestampMs: 0,
            status: 'unavailable',
            reasonCode: 'ENGINE_UNAVAILABLE',
            phaseKey: 'viz.unavailableInterval',
            fallbackLabel: 'Engine observations pending',
            summaryKey: 'reasons.ENGINE_UNAVAILABLE',
            fallbackSummary:
              'Live camera framing active; remote inference markers appear when engine connects.',
          },
        ],
        mediaUrl: options.mediaUrl,
        mediaPermitted: Boolean(options.mediaPermitted),
      };
    }
    return sample;
  }

  const frames = receipt.landmarksSequence.map((frame) => ({
    ...frame,
    sourceWidth: frame.sourceWidth ?? 960,
    sourceHeight: frame.sourceHeight ?? 720,
    landmarks: frame.landmarks.map((pt) => ({
      ...pt,
      id: pt.id ?? pt.name,
      coordinateSpace: pt.coordinateSpace ?? 'normalized_image',
      provenance: pt.provenance ?? 'filtered_estimate',
      presence: pt.presence ?? pt.visibility ?? 0.95,
    })),
    worldLandmarks:
      frame.worldLandmarks ??
      frame.landmarks.map((pt) => ({
        ...pt,
        id: pt.id ?? pt.name,
        x: (pt.x - 0.5) * 1.65,
        y: (pt.y - 0.56) * 1.65,
        z: (pt.z ?? 0) * 1.2,
        coordinateSpace: 'world_meters' as const,
        provenance: pt.provenance ?? 'model_estimate',
        presence: pt.presence ?? pt.visibility ?? 0.95,
      })),
  }));

  const markers: VisualizationEvidenceMarker[] = receipt.timeline.map((marker, idx) => {
    const obs = receipt.observations[idx] ?? receipt.observations[0];
    return {
      id: marker.id,
      startMs: Math.max(0, marker.timestampMs - 250),
      endMs: Math.min(receipt.durationMs || 3600, marker.timestampMs + 350),
      timestampMs: marker.timestampMs,
      status:
        receipt.qualityTier === 'insufficient'
          ? 'insufficient'
          : marker.status === 'good'
            ? 'good'
            : 'attention',
      reasonCode: receipt.reasonCodes[0] ?? 'READY_OK',
      phaseKey: marker.phaseKey,
      fallbackLabel: marker.fallbackLabel,
      summaryKey: obs?.summaryKey ?? receipt.summaryKey,
      fallbackSummary: obs?.fallbackSummary ?? receipt.fallbackSummary,
      jointFocus: obs?.jointFocus,
    };
  });

  if (receipt.qualityTier === 'insufficient' && markers.length === 0) {
    markers.push({
      id: 'insufficient-receipt',
      startMs: 0,
      endMs: receipt.durationMs || 3600,
      timestampMs: 0,
      status: 'insufficient',
      reasonCode: receipt.reasonCodes[0] ?? 'PARTIAL_OCCLUSION',
      phaseKey: 'viz.insufficientInterval',
      fallbackLabel: 'Insufficient evidence',
      summaryKey: receipt.summaryKey,
      fallbackSummary: receipt.fallbackSummary,
    });
  }

  return {
    sessionId: receipt.sessionId,
    source: receipt.source,
    sportId: receipt.sportId,
    protocolId: receipt.protocolId,
    durationMs: receipt.durationMs || 3600,
    viewInfo: {
      sourceWidth: frames[0]?.sourceWidth ?? 960,
      sourceHeight: frames[0]?.sourceHeight ?? 720,
      rotationDeg: 0,
      mirrored: Boolean(options?.mirrored),
      objectFit: 'contain',
    },
    calibration: {
      unit: 'degrees',
      calibrated: receipt.qualityTier === 'sufficient',
    },
    frames,
    hasWorldLandmarks: frames.some((f) => Boolean(f.worldLandmarks?.length)),
    evidenceMarkers: markers,
    mediaUrl: options?.mediaUrl,
    mediaPermitted: Boolean(options?.mediaPermitted),
  };
}

