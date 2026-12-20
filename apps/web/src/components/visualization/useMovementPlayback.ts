import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LandmarkFrame, LandmarkPoint, VisualizationEvidenceMarker, VisualizationSessionPayload } from '@thiran/contracts';
import {
  findNearestFrameByTime,
  interpolateWorldLandmarksDisplayOnly,
  isLandmarkReliable,
} from '@/lib/landmarkMapping';

/**
 * Smooths motion for display playback between valid keyframes without touching
 * occluded/missing intervals or evidence/measurement values.
 */
function interpolateFrameForDisplay(
  frames: LandmarkFrame[],
  timeMs: number
): LandmarkFrame | null {
  if (frames.length === 0) return null;
  if (frames.length === 1 || timeMs <= frames[0].timestampMs) return frames[0];
  const last = frames[frames.length - 1];
  if (timeMs >= last.timestampMs) return last;

  let lo = 0;
  for (let i = 0; i < frames.length - 1; i++) {
    if (frames[i].timestampMs <= timeMs && timeMs <= frames[i + 1].timestampMs) {
      lo = i;
      break;
    }
  }
  const frameA = frames[lo];
  const frameB = frames[lo + 1];
  const span = frameB.timestampMs - frameA.timestampMs;
  if (span <= 0) return frameA;

  const alpha = Math.max(0, Math.min(1, (timeMs - frameA.timestampMs) / span));
  const mapB = new Map(frameB.landmarks.map((pt) => [pt.name, pt]));

  const landmarks: LandmarkPoint[] = frameA.landmarks.map((ptA) => {
    const ptB = mapB.get(ptA.name);
    if (!ptB || !isLandmarkReliable(ptA) || !isLandmarkReliable(ptB)) {
      return alpha < 0.5 ? ptA : (ptB ?? ptA);
    }
    return {
      ...ptA,
      x: ptA.x + (ptB.x - ptA.x) * alpha,
      y: ptA.y + (ptB.y - ptA.y) * alpha,
      z: (ptA.z ?? 0) + ((ptB.z ?? 0) - (ptA.z ?? 0)) * alpha,
      provenance: 'visual_interpolation',
    };
  });

  const worldLandmarks = interpolateWorldLandmarksDisplayOnly(frameA, frameB, alpha);

  return {
    ...(alpha < 0.5 ? frameA : frameB),
    timestampMs: Math.round(timeMs),
    landmarks,
    worldLandmarks: worldLandmarks ?? (alpha < 0.5 ? frameA.worldLandmarks : frameB.worldLandmarks),
  };
}

export type PlaybackSpeed = 0.25 | 0.5 | 1 | 1.5;

export interface MovementPlaybackController {
  currentTimeMs: number;
  durationMs: number;
  playing: boolean;
  playbackRate: PlaybackSpeed;
  selectedEvidenceId: string | null;
  selectedEvidence: VisualizationEvidenceMarker | null;
  showOverlay: boolean;
  currentFrame: LandmarkFrame | null;
  currentFrameIndex: number;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  restart: () => void;
  seek: (timeMs: number) => void;
  setPlaybackRate: (rate: PlaybackSpeed) => void;
  setShowOverlay: (show: boolean) => void;
  selectEvidence: (markerOrId: VisualizationEvidenceMarker | string | null) => void;
  bindVideoElement: (video: HTMLVideoElement | null) => void;
}

export function useMovementPlayback(
  payload: VisualizationSessionPayload,
  options?: { initialPlaying?: boolean; initialTimeMs?: number }
): MovementPlaybackController {
  const durationMs = Math.max(100, payload.durationMs);
  const [currentTimeMs, setCurrentTimeMs] = useState<number>(() =>
    Math.max(0, Math.min(durationMs, options?.initialTimeMs ?? 0))
  );
  const [playing, setPlaying] = useState<boolean>(Boolean(options?.initialPlaying));
  const [playbackRate, setPlaybackRateState] = useState<PlaybackSpeed>(1);
  const [selectedEvidenceId, setSelectedEvidenceId] = useState<string | null>(
    payload.evidenceMarkers[0]?.id ?? null
  );
  const [showOverlay, setShowOverlay] = useState<boolean>(true);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastPerfRef = useRef<number | null>(null);
  const prevSessionKeyRef = useRef<string>(`${payload.sessionId}:${payload.protocolId}`);

  // Reset cleanly when the underlying playback source changes
  useEffect(() => {
    const nextKey = `${payload.sessionId}:${payload.protocolId}`;
    if (prevSessionKeyRef.current !== nextKey) {
      prevSessionKeyRef.current = nextKey;
      setPlaying(false);
      setCurrentTimeMs(0);
      setSelectedEvidenceId(payload.evidenceMarkers[0]?.id ?? null);
    }
  }, [payload.sessionId, payload.protocolId, payload.evidenceMarkers]);

  const stopClock = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastPerfRef.current = null;
  }, []);

  // Cleanup animation callback on unmount
  useEffect(() => () => stopClock(), [stopClock]);

  useEffect(() => {
    if (!playing) {
      stopClock();
      if (videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
      }
      return;
    }

    const useMediaClock = Boolean(payload.mediaUrl && payload.mediaPermitted && videoRef.current);
    if (useMediaClock && videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
      void videoRef.current.play().catch(() => {
        // Fallback to monotonic landmark clock if video play fails
      });
    }

    const tick = (now: number) => {
      const videoEl = videoRef.current;
      if (payload.mediaUrl && payload.mediaPermitted && videoEl && !videoEl.paused) {
        const mediaMs = videoEl.currentTime * 1000;
        if (mediaMs >= durationMs) {
          setCurrentTimeMs(durationMs);
          setPlaying(false);
          return;
        }
        setCurrentTimeMs(mediaMs);
      } else {
        if (lastPerfRef.current === null) {
          lastPerfRef.current = now;
        }
        const delta = Math.max(0, now - lastPerfRef.current) * playbackRate;
        lastPerfRef.current = now;

        setCurrentTimeMs((prev) => {
          const next = prev + delta;
          if (next >= durationMs) {
            setPlaying(false);
            return durationMs;
          }
          return next;
        });
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return stopClock;
  }, [playing, playbackRate, durationMs, payload.mediaUrl, payload.mediaPermitted, stopClock]);

  const seek = useCallback(
    (timeMs: number) => {
      const clamped = Math.max(0, Math.min(durationMs, timeMs));
      setCurrentTimeMs(clamped);
      if (videoRef.current && payload.mediaUrl && payload.mediaPermitted) {
        videoRef.current.currentTime = clamped / 1000;
      }
    },
    [durationMs, payload.mediaUrl, payload.mediaPermitted]
  );

  const play = useCallback(() => {
    if (currentTimeMs >= durationMs) {
      seek(0);
    }
    setPlaying(true);
  }, [currentTimeMs, durationMs, seek]);

  const pause = useCallback(() => {
    setPlaying(false);
  }, []);

  const togglePlay = useCallback(() => {
    if (playing) {
      pause();
    } else {
      play();
    }
  }, [playing, pause, play]);

  const restart = useCallback(() => {
    seek(0);
    setPlaying(true);
  }, [seek]);

  const setPlaybackRate = useCallback((rate: PlaybackSpeed) => {
    setPlaybackRateState(rate);
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
  }, []);

  const selectEvidence = useCallback(
    (markerOrId: VisualizationEvidenceMarker | string | null) => {
      if (!markerOrId) {
        setSelectedEvidenceId(null);
        return;
      }
      const marker =
        typeof markerOrId === 'string'
          ? payload.evidenceMarkers.find((m) => m.id === markerOrId)
          : markerOrId;
      if (!marker) return;
      setSelectedEvidenceId(marker.id);
      seek(marker.timestampMs);
    },
    [payload.evidenceMarkers, seek]
  );

  const bindVideoElement = useCallback((video: HTMLVideoElement | null) => {
    videoRef.current = video;
  }, []);

  const nearest = useMemo(
    () => findNearestFrameByTime(payload.frames, currentTimeMs),
    [payload.frames, currentTimeMs]
  );

  const interpolatedFrame = useMemo(
    () => interpolateFrameForDisplay(payload.frames, currentTimeMs),
    [payload.frames, currentTimeMs]
  );

  const selectedEvidence = useMemo(
    () => payload.evidenceMarkers.find((m) => m.id === selectedEvidenceId) ?? null,
    [payload.evidenceMarkers, selectedEvidenceId]
  );

  return {
    currentTimeMs,
    durationMs,
    playing,
    playbackRate,
    selectedEvidenceId,
    selectedEvidence,
    showOverlay,
    currentFrame: interpolatedFrame ?? nearest?.frame ?? null,
    currentFrameIndex: nearest?.index ?? 0,
    play,
    pause,
    togglePlay,
    restart,
    seek,
    setPlaybackRate,
    setShowOverlay,
    selectEvidence,
    bindVideoElement,
  };
}

