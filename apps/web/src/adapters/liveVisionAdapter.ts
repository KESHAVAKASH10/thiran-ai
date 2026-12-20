import type {
  AssessmentState,
  EvidenceReceipt,
  LandmarkFrame,
  LandmarkPoint,
  ObservationItem,
  ReadinessReasonCode,
  StartSessionOptions,
  TimelineMarker,
  VisionEngineAdapter,
  VisionEngineCapabilities,
  VisionEngineEvent,
} from '@thiran/contracts';
import {
  MonoFusion,
  describeAngleReason,
  exerciseProtocol,
  explainReason,
  type EngineSnapshot,
  type ExerciseEvent,
  type ExerciseKind,
  type PoseObservation,
} from '@thiran/monofusion';
import { SAMPLE_SPRINT_FRAMES } from './sampleData';

interface ExternalMember2Hook {
  analyzeFrame?: (video: HTMLVideoElement) => {
    ready?: boolean;
    reasonCodes?: ReadinessReasonCode[];
  };
}

declare global {
  interface Window {
    __THIRAN_MEMBER2_ENGINE__?: ExternalMember2Hook;
  }
}

export interface MonoFusionLiveTelemetry {
  engineConnected: boolean;
  exerciseKind: ExerciseKind;
  phase: string;
  validCount: number;
  invalidCount: number;
  unassessableCount: number;
  lightingStatus: string;
  subjectStatus: string;
  subjectCount: number;
  executionPath: string;
  lastMistakeSeq: number;
  lastMistakeCode: string | null;
  lastMistakeMessage: string | null;
  lastValidSeq: number;
}

export function describeMistakeCode(
  code: string,
  ts = 0,
  metrics?: Record<string, number | null>
): string {
  const angleMsg = describeAngleReason(code);
  if (angleMsg) return angleMsg;
  const cat = explainReason(code, Math.max(0, ts)).category;
  const minElbow = metrics?.minElbowAngle;
  const minBody = metrics?.minBodyAngle;
  const minKnee = metrics?.minKneeAngle;
  const durMs = metrics?.repDurationMs;

  if (code === 'PUSHUP_DEPTH_NOT_REACHED') {
    if (typeof minElbow === 'number' && Number.isFinite(minElbow)) {
      return `Push-up depth not reached: elbows only bent to ${minElbow} degrees. Lower chest deeper.`;
    }
    return 'Push-up depth not reached — lower chest closer to the floor.';
  }
  if (code === 'HIP_ALIGNMENT_LOST') {
    if (typeof minBody === 'number' && Number.isFinite(minBody)) {
      return `Hips dropped to ${minBody} degrees during push-up. Tighten your core and keep your body straight.`;
    }
    return 'Hip alignment lost — keep torso, hips, and ankles in a straight line.';
  }
  if (code === 'SQUAT_DEPTH_NOT_REACHED') {
    if (typeof minKnee === 'number' && Number.isFinite(minKnee)) {
      return `Squat depth not reached: knees only bent to ${minKnee} degrees. Lower deeper.`;
    }
    return 'Squat depth not reached — bend knees deeper toward knee level.';
  }
  if (code === 'MOVEMENT_TOO_BRIEF' && typeof durMs === 'number' && Number.isFinite(durMs)) {
    return `Too fast: repetition lasted only ${(durMs / 1000).toFixed(1)} seconds. Move with control.`;
  }

  const map: Record<string, string> = {
    FACE_REFERENCE_NOT_ABOVE_BAR: 'Pull-up height too low — pull chin toward wrist level.',
    BILATERAL_LIFTOFF_NOT_OBSERVED: 'Jump liftoff unclear — push off cleanly with both feet.',
    MOVEMENT_TOO_BRIEF: 'Movement was too fast — pause briefly at full range.',
    OBSERVED_RANGE_INCOMPLETE: 'Full movement range was not reached before returning.',
    OBSERVED_RETURN_INCOMPLETE: 'Did not return to start stance before session ended.',
    TRACKING_INTERRUPTED: 'Brief tracking pause — keep full body inside the frame.',
    LOW_LIGHT: 'Low lighting — face a brighter light source.',
    SUBJECT_LOST: 'Athlete moved out of view — stay centered in frame.',
  };
  return map[code] ?? `${code} (${cat})`;
}

const MEDIAPIPE_INDEX_TO_THIRAN: ReadonlyArray<{ index: number; name: string }> = [
  { index: 0, name: 'nose' },
  { index: 11, name: 'left_shoulder' },
  { index: 12, name: 'right_shoulder' },
  { index: 13, name: 'left_elbow' },
  { index: 14, name: 'right_elbow' },
  { index: 15, name: 'left_wrist' },
  { index: 16, name: 'right_wrist' },
  { index: 23, name: 'left_hip' },
  { index: 24, name: 'right_hip' },
  { index: 25, name: 'left_knee' },
  { index: 26, name: 'right_knee' },
  { index: 27, name: 'left_ankle' },
  { index: 28, name: 'right_ankle' },
];

export function sportIdToExerciseKind(sportId: string): ExerciseKind {
  switch (sportId) {
    case 'squat':
      return 'squat';
    case 'pushup':
      return 'pushup';
    case 'pullup':
      return 'pullup';
    case 'vertical_jump':
      return 'verticaljump';
    default:
      return 'running';
  }
}

export function mapMonoFusionReason(code: string): ReadinessReasonCode {
  switch (code) {
    case 'LOW_LIGHT':
      return 'IMPROVE_LIGHTING';
    case 'CAMERA_UNSTABLE':
      return 'STABILIZE_CAMERA';
    case 'SUBJECT_LOST':
    case 'NO_PERSON':
    case 'OUT_OF_FRAME':
      return 'MOVE_INTO_FRAME';
    case 'REQUIRED_LANDMARK_MISSING':
    case 'PARTIAL_OCCLUSION':
    case 'TRACKING_INTERRUPTED':
      return 'PARTIAL_OCCLUSION';
    case 'MODEL_LOAD_FAILED':
    case 'ENGINE_DISPOSED':
      return 'ENGINE_UNAVAILABLE';
    default:
      return code as ReadinessReasonCode;
  }
}

export function mapMonoFusionPoseToFrame(
  pose: PoseObservation,
  labelKey?: string
): LandmarkFrame {
  const mapPoint = (
    p: { x: number; y: number; z?: number; visibility?: number; presence?: number } | undefined,
    name: string,
    space: 'normalized_image' | 'world_meters'
  ): LandmarkPoint => ({
    id: name,
    name,
    x: p?.x ?? 0.5,
    y: p?.y ?? 0.5,
    z: p?.z ?? 0,
    visibility: p?.visibility ?? 0,
    presence: p?.presence ?? p?.visibility ?? 0,
    coordinateSpace: space,
    provenance: pose.source === 'synthetic' ? 'filtered_estimate' : 'model_estimate',
  });

  const landmarks = MEDIAPIPE_INDEX_TO_THIRAN.map(({ index, name }) =>
    mapPoint(pose.landmarks[index], name, 'normalized_image')
  );

  const worldLandmarks = pose.worldLandmarks?.length
    ? MEDIAPIPE_INDEX_TO_THIRAN.map(({ index, name }) =>
        mapPoint(pose.worldLandmarks[index], name, 'world_meters')
      )
    : undefined;

  return {
    timestampMs: Math.round(pose.timestampMs),
    labelKey,
    sourceWidth: pose.width || 960,
    sourceHeight: pose.height || 720,
    landmarks,
    worldLandmarks,
  };
}

function smoothLandmarkPointList(
  prevList: LandmarkPoint[] | undefined,
  nextList: LandmarkPoint[] | undefined,
  isWorld: boolean
): LandmarkPoint[] | undefined {
  if (!nextList) return undefined;
  if (!prevList || prevList.length === 0) return nextList;
  const prevByName = new Map(prevList.map((pt) => [pt.name, pt]));
  const maxStepXY = isWorld ? 0.14 : 0.085;
  const maxStepZ = isWorld ? 0.09 : 0.06;

  return nextList.map((pt) => {
    const prev = prevByName.get(pt.name);
    if (!prev || (pt.visibility ?? 1) < 0.25 || (prev.visibility ?? 1) < 0.25) {
      return pt;
    }
    const clampDelta = (rawDelta: number, alpha: number, limit: number) =>
      Math.max(-limit, Math.min(limit, rawDelta * alpha));
    return {
      ...pt,
      x: prev.x + clampDelta(pt.x - prev.x, 0.34, maxStepXY),
      y: prev.y + clampDelta(pt.y - prev.y, 0.34, maxStepXY),
      z: (prev.z ?? 0) + clampDelta((pt.z ?? 0) - (prev.z ?? 0), 0.2, maxStepZ),
    };
  });
}

/**
 * Applies temporal EMA + depth spike damping across sequential pose frames so
 * both live camera and recorded video 2D/3D replays remain steady without jitter.
 */
export function smoothPoseFrame(
  prevFrame: LandmarkFrame | undefined,
  nextFrame: LandmarkFrame
): LandmarkFrame {
  if (!prevFrame) return nextFrame;
  return {
    ...nextFrame,
    landmarks: smoothLandmarkPointList(prevFrame.landmarks, nextFrame.landmarks, false) ?? nextFrame.landmarks,
    worldLandmarks: smoothLandmarkPointList(prevFrame.worldLandmarks, nextFrame.worldLandmarks, true),
  };
}

export class LiveVisionAdapter implements VisionEngineAdapter {
  readonly id = 'member2-monofusion-adapter';

  private listeners = new Set<(event: VisionEngineEvent) => void>();
  private telemetryListeners = new Set<(telemetry: MonoFusionLiveTelemetry) => void>();
  private stream: MediaStream | null = null;
  private timerId: number | null = null;
  private currentState: AssessmentState = 'idle';
  private elapsedMs = 0;
  private framesAnalyzed = 0;
  private activeOptions: StartSessionOptions | null = null;

  private engine: MonoFusion | null = null;
  private recordedFrames: LandmarkFrame[] = [];
  private exerciseEvents: ExerciseEvent[] = [];
  private lastSnapshot: EngineSnapshot | null = null;
  private sessionStartWallMs = Date.now();
  private accumulatedActiveMs = 0;
  private segmentStartWallMs: number | null = null;
  private preservedCounts = { validCount: 0, invalidCount: 0, unassessableCount: 0 };
  private lastMistakeSeq = 0;
  private lastMistakeCode: string | null = null;
  private lastMistakeMessage: string | null = null;
  private lastValidSeq = 0;
  private engineModeActive = false;

  getPreservedCounts(): { validCount: number; invalidCount: number; unassessableCount: number } {
    const ex = this.engine?.exercise ?? this.lastSnapshot?.exercise;
    if (ex) {
      return {
        validCount: Math.max(this.preservedCounts.validCount, ex.validCount),
        invalidCount: Math.max(this.preservedCounts.invalidCount, ex.invalidCount),
        unassessableCount: Math.max(this.preservedCounts.unassessableCount, ex.unassessableCount),
      };
    }
    return { ...this.preservedCounts };
  }

  private getCurrentActiveElapsedMs(videoProgressPosMs?: number): number {
    if (typeof videoProgressPosMs === 'number' && videoProgressPosMs > 0) {
      return Math.round(videoProgressPosMs);
    }
    const runningSlice = this.segmentStartWallMs !== null ? Math.max(0, Date.now() - this.segmentStartWallMs) : 0;
    return Math.round(this.accumulatedActiveMs + runningSlice);
  }

  private freezeActiveTimer(): void {
    if (this.segmentStartWallMs !== null) {
      this.accumulatedActiveMs += Math.max(0, Date.now() - this.segmentStartWallMs);
      this.segmentStartWallMs = null;
    }
    this.elapsedMs = Math.round(this.accumulatedActiveMs);
  }

  private handleTrackEnded = () => {
    this.pauseSession('PARTIAL_OCCLUSION');
  };

  getCapabilities(): VisionEngineCapabilities {
    return {
      mode: 'live',
      available: typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia),
      supportsAutoPilot: false,
      supportsLowPowerMode: true,
      connectionStatus: 'connected',
      statusNoteKey: 'assess.adapterStatusMonoFusionConnected',
    };
  }

  getTelemetry(): MonoFusionLiveTelemetry | null {
    if (!this.engine && !this.lastSnapshot) return null;
    const exerciseKind = sportIdToExerciseKind(this.activeOptions?.sportId ?? 'sprint');
    const ex = this.lastSnapshot?.exercise;
    return {
      engineConnected: this.engineModeActive,
      exerciseKind: ex?.kind ?? exerciseKind,
      phase: ex?.phase ?? this.lastSnapshot?.phase ?? 'SEEK_START',
      validCount: ex?.validCount ?? 0,
      invalidCount: ex?.invalidCount ?? 0,
      unassessableCount: ex?.unassessableCount ?? 0,
      lightingStatus: this.lastSnapshot?.lighting?.status ?? 'pending',
      subjectStatus: this.lastSnapshot?.subject?.status ?? 'searching',
      subjectCount:
        this.lastSnapshot?.pose?.subjectCount ??
        (this.lastSnapshot?.subject?.status === 'ambiguous'
          ? 2
          : this.lastSnapshot?.subject?.status === 'locked'
            ? 1
            : 0),
      executionPath: this.lastSnapshot?.executionPath ?? 'monofusion',
      lastMistakeSeq: this.lastMistakeSeq,
      lastMistakeCode: this.lastMistakeCode,
      lastMistakeMessage: this.lastMistakeMessage,
      lastValidSeq: this.lastValidSeq,
    };
  }

  subscribeTelemetry(listener: (t: MonoFusionLiveTelemetry) => void): () => void {
    this.telemetryListeners.add(listener);
    return () => {
      this.telemetryListeners.delete(listener);
    };
  }

  async requestCameraStream(): Promise<{
    stream: MediaStream | null;
    errorState?: 'permission_denied' | 'camera_unavailable' | 'error';
  }> {
    this.emit({
      state: 'requesting_permission',
      reasonCodes: [],
      elapsedMs: 0,
      progressPercent: 0,
    });

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.currentState = 'camera_unavailable';
      this.emit({
        state: 'camera_unavailable',
        reasonCodes: ['ENGINE_UNAVAILABLE'],
        elapsedMs: 0,
        progressPercent: 0,
      });
      return { stream: null, errorState: 'camera_unavailable' };
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 960 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      this.attachStream(stream);
      return { stream };
    } catch (err) {
      const domErr = err as { name?: string };
      const denied = domErr?.name === 'NotAllowedError' || domErr?.name === 'PermissionDeniedError';
      const unavailable = domErr?.name === 'NotFoundError' || domErr?.name === 'DevicesNotFoundError';
      const errorState = denied ? 'permission_denied' : unavailable ? 'camera_unavailable' : 'error';
      this.currentState = errorState;
      this.emit({
        state: errorState,
        reasonCodes: [denied ? 'MOVE_INTO_FRAME' : 'ENGINE_UNAVAILABLE'],
        elapsedMs: 0,
        progressPercent: 0,
        fallbackError: domErr?.name ?? 'Camera setup error',
      });
      return { stream: null, errorState };
    }
  }

  attachStream(stream: MediaStream): void {
    if (this.stream === stream) return;
    this.cleanupStream();
    this.stream = stream;
    for (const track of stream.getVideoTracks()) {
      track.addEventListener('ended', this.handleTrackEnded);
    }
  }

  async checkReadiness(
    videoElement?: HTMLVideoElement | null
  ): Promise<{ ready: boolean; reasonCodes: ReadinessReasonCode[] }> {
    this.emit({
      state: 'checking_setup',
      reasonCodes: ['HOLD_START_POSE'],
      elapsedMs: this.elapsedMs,
      progressPercent: 0,
    });

    await new Promise((r) => window.setTimeout(r, 250));

    const hasActiveTrack = Boolean(
      this.stream?.getVideoTracks().some((track) => track.readyState === 'live')
    );

    if (!hasActiveTrack) {
      this.currentState = 'camera_unavailable';
      this.emit({
        state: 'camera_unavailable',
        reasonCodes: ['MOVE_INTO_FRAME'],
        elapsedMs: 0,
        progressPercent: 0,
      });
      return { ready: false, reasonCodes: ['MOVE_INTO_FRAME'] };
    }

    const hook = window.__THIRAN_MEMBER2_ENGINE__;
    if (hook?.analyzeFrame && videoElement) {
      const res = hook.analyzeFrame(videoElement);
      if (!res.ready) {
        const codes = res.reasonCodes?.length ? res.reasonCodes : ['MOVE_INTO_FRAME'];
        this.currentState = 'checking_setup';
        this.emit({
          state: 'checking_setup',
          reasonCodes: codes,
          elapsedMs: this.elapsedMs,
          progressPercent: 0,
        });
        return { ready: false, reasonCodes: codes };
      }
    }

    this.currentState = 'ready';
    this.emit({
      state: 'ready',
      reasonCodes: ['READY_OK'],
      elapsedMs: 0,
      progressPercent: 0,
    });
    return { ready: true, reasonCodes: ['READY_OK'] };
  }

  private disposeEngine(): void {
    if (this.engine) {
      this.engine.dispose();
      this.engine = null;
    }
    this.engineModeActive = false;
  }

  private wireEngineListeners(engine: MonoFusion, isVideoFile: boolean): void {
    engine.addEventListener('exercise-event', (e) => {
      const ev = (e as CustomEvent<ExerciseEvent>).detail;
      this.exerciseEvents.push(ev);
      if (this.exerciseEvents.length > 60) {
        this.exerciseEvents.shift();
      }
      if (ev.status === 'VALID') {
        this.lastValidSeq += 1;
      } else {
        const code = ev.reasonCodes[0] ?? 'OBSERVED_RANGE_INCOMPLETE';
        this.lastMistakeSeq += 1;
        this.lastMistakeCode = code;
        this.lastMistakeMessage = describeMistakeCode(code, ev.timestampMs, ev.metrics);
      }
      const telemetry = this.getTelemetry();
      if (telemetry) {
        for (const listener of this.telemetryListeners) {
          listener(telemetry);
        }
      }
    });

    engine.addEventListener('update', (e) => {
      const snap = (e as CustomEvent<EngineSnapshot>).detail;
      this.lastSnapshot = snap;
      const telemetry = this.getTelemetry();
      if (telemetry) {
        for (const listener of this.telemetryListeners) {
          listener(telemetry);
        }
      }

      if (snap.pose) {
        this.framesAnalyzed += 1;
        const mappedRaw = mapMonoFusionPoseToFrame(snap.pose);
        const mappedFrame = smoothPoseFrame(this.recordedFrames.at(-1), mappedRaw);
        this.recordedFrames.push(mappedFrame);
        if (this.recordedFrames.length > 320) {
          this.recordedFrames.shift();
        }
      }

      this.elapsedMs = this.getCurrentActiveElapsedMs(snap.videoProgress?.positionMs);
      if (snap.exercise) {
        this.preservedCounts = {
          validCount: snap.exercise.validCount,
          invalidCount: snap.exercise.invalidCount,
          unassessableCount: snap.exercise.unassessableCount,
        };
      }

      const progressPercent = snap.videoProgress && snap.videoProgress.durationMs > 0
        ? Math.min(100, Math.round((snap.videoProgress.positionMs / snap.videoProgress.durationMs) * 100))
        : Math.min(95, Math.round((this.elapsedMs / 8000) * 100));

      if (isVideoFile && snap.status === 'COMPLETED') {
        this.freezeActiveTimer();
        this.finalizeMonoFusionSession();
        this.disposeEngine();
        return;
      }

      if (snap.status === 'INTERRUPTED') {
        this.freezeActiveTimer();
        const mappedReasons: ReadinessReasonCode[] = snap.reasons.length
          ? snap.reasons.map(mapMonoFusionReason)
          : ['PARTIAL_OCCLUSION'];
        this.currentState = 'interrupted';
        this.emit({
          state: 'interrupted',
          reasonCodes: mappedReasons,
          elapsedMs: this.elapsedMs,
          progressPercent,
        });
        return;
      }

      if (snap.status === 'ERROR') {
        const mappedReasons: ReadinessReasonCode[] = snap.reasons.length
          ? snap.reasons.map(mapMonoFusionReason)
          : ['ENGINE_UNAVAILABLE'];
        this.currentState = 'error';
        this.emit({
          state: 'error',
          reasonCodes: mappedReasons,
          elapsedMs: this.elapsedMs,
          progressPercent,
          fallbackError: snap.reasons.join(', ') || 'MonoFusion inference error',
        });
        return;
      }

      if (snap.status === 'ASSESSING') {
        const mappedReasons: ReadinessReasonCode[] = snap.reasons.length
          ? snap.reasons.map(mapMonoFusionReason)
          : ['READY_OK'];
        const latestFrame = this.recordedFrames.at(-1);
        this.emit({
          state: 'active',
          reasonCodes: this.activeOptions?.lowPowerMode
            ? [...mappedReasons, 'LOW_POWER_SUGGESTED']
            : mappedReasons,
          currentFrame: latestFrame,
          elapsedMs: this.elapsedMs,
          progressPercent,
        });
      }
    });
  }

  async startSession(options: StartSessionOptions): Promise<void> {
    this.stopTimer();
    this.disposeEngine();
    this.activeOptions = options;
    this.recordedFrames = [];
    this.exerciseEvents = [];
    this.lastSnapshot = null;
    this.elapsedMs = 0;
    this.accumulatedActiveMs = 0;
    this.segmentStartWallMs = Date.now();
    this.framesAnalyzed = 0;
    this.sessionStartWallMs = Date.now();
    this.preservedCounts = options.initialCounts
      ? { ...options.initialCounts }
      : { validCount: 0, invalidCount: 0, unassessableCount: 0 };

    if (options.stream) {
      this.attachStream(options.stream);
    }

    const kind = sportIdToExerciseKind(options.sportId);
    const useSimpleMode = (options.ruleMode ?? 'practice') !== 'strict';
    const videoEl = options.videoElement ?? document.createElement('video');

    try {
      const engine = new MonoFusion(videoEl, exerciseProtocol(kind, { simpleMode: useSimpleMode }), {
        exercise: kind,
        exerciseOptions: {
          simpleMode: useSimpleMode,
          strictMode: !useSimpleMode,
          ...(useSimpleMode
            ? {}
            : {
                dwellFrames: 3,
                minDurationMs: 450,
                extensionAngle: 160,
                flexionAngle: kind === 'pushup' ? 90 : 95,
              }),
        },
      });
      if (options.initialCounts) {
        engine.exercise?.restoreCounts(
          options.initialCounts.validCount,
          options.initialCounts.invalidCount,
          options.initialCounts.unassessableCount
        );
      }
      engine.setViewpointConfirmed(true);
      engine.setMode(options.lowPowerMode ? 'BATTERY_SAVER' : 'BALANCED');
      this.engine = engine;
      this.engineModeActive = true;
      this.wireEngineListeners(engine, false);
      this.currentState = 'active';
      await engine.startCamera(this.stream ?? undefined);
      this.emit({
        state: 'active',
        reasonCodes: options.lowPowerMode ? ['READY_OK', 'LOW_POWER_SUGGESTED'] : ['READY_OK'],
        elapsedMs: this.getCurrentActiveElapsedMs(),
        progressPercent: 0,
      });
    } catch (err) {
      // Fallback when local MediaPipe WASM/model cannot initialize (e.g. headless jsdom)
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('MonoFusion camera fallback:', err);
      }
      this.disposeEngine();
      this.currentState = 'active';
      this.runFallbackCaptureTimer();
    }
  }

  async analyzeVideoFile(file: File, options: StartSessionOptions): Promise<void> {
    this.stopTimer();
    this.disposeEngine();
    this.cleanupStream();
    this.activeOptions = options;
    this.recordedFrames = [];
    this.exerciseEvents = [];
    this.lastSnapshot = null;
    this.elapsedMs = 0;
    this.accumulatedActiveMs = 0;
    this.segmentStartWallMs = Date.now();
    this.framesAnalyzed = 0;
    this.sessionStartWallMs = Date.now();
    this.preservedCounts = { validCount: 0, invalidCount: 0, unassessableCount: 0 };
    this.lastMistakeSeq = 0;
    this.lastMistakeCode = null;
    this.lastMistakeMessage = null;
    this.lastValidSeq = 0;

    const kind = sportIdToExerciseKind(options.sportId);
    const useSimpleMode = (options.ruleMode ?? 'practice') !== 'strict';
    const videoEl = options.videoElement ?? document.createElement('video');

    try {
      const engine = new MonoFusion(videoEl, exerciseProtocol(kind, { simpleMode: useSimpleMode }), {
        exercise: kind,
        exerciseOptions: {
          simpleMode: useSimpleMode,
          strictMode: !useSimpleMode,
          ...(useSimpleMode
            ? {}
            : {
                dwellFrames: 3,
                minDurationMs: 450,
                extensionAngle: 160,
                flexionAngle: kind === 'pushup' ? 90 : 95,
              }),
        },
      });
      engine.setViewpointConfirmed(true);
      engine.setMode(options.lowPowerMode ? 'BATTERY_SAVER' : 'BALANCED');
      this.engine = engine;
      this.engineModeActive = true;
      this.wireEngineListeners(engine, true);
      this.currentState = 'active';
      this.emit({
        state: 'active',
        reasonCodes: ['HOLD_START_POSE'],
        elapsedMs: 0,
        progressPercent: 0,
      });
      await engine.loadVideo(file);
    } catch (err) {
      this.disposeEngine();
      this.currentState = 'error';
      this.emit({
        state: 'error',
        reasonCodes: ['ENGINE_UNAVAILABLE'],
        elapsedMs: 0,
        progressPercent: 0,
        fallbackError: err instanceof Error ? err.message : 'Unable to analyze video file',
      });
    }
  }

  pauseSession(reasonCode: ReadinessReasonCode = 'PARTIAL_OCCLUSION'): void {
    if (this.currentState !== 'active') return;
    this.stopTimer();
    this.freezeActiveTimer();
    this.preservedCounts = this.getPreservedCounts();
    if (this.engine) {
      this.engine.pause(reasonCode);
    }
    this.currentState = 'interrupted';
    this.emit({
      state: 'interrupted',
      reasonCodes: [reasonCode],
      elapsedMs: this.elapsedMs,
      progressPercent: Math.min(95, Math.round((this.elapsedMs / 5000) * 100)),
    });
  }

  async markReadyToResume(): Promise<boolean> {
    const check = await this.checkReadiness(this.activeOptions?.videoElement);
    if (!check.ready) {
      return false;
    }
    this.currentState = 'ready_to_resume';
    this.emit({
      state: 'ready_to_resume',
      reasonCodes: check.reasonCodes,
      elapsedMs: this.elapsedMs,
      progressPercent: Math.min(95, Math.round((this.elapsedMs / 5000) * 100)),
    });
    return true;
  }

  async resumeSession(): Promise<void> {
    if (this.currentState !== 'ready_to_resume') return;
    this.currentState = 'active';
    this.segmentStartWallMs = Date.now();
    if (this.engine) {
      const counts = this.preservedCounts;
      this.engine.exercise?.restoreCounts(
        counts.validCount,
        counts.invalidCount,
        counts.unassessableCount
      );
      await this.engine.resume();
      this.engine.exercise?.restoreCounts(
        counts.validCount,
        counts.invalidCount,
        counts.unassessableCount
      );
    } else {
      this.runFallbackCaptureTimer();
    }
  }

  stopSession(): void {
    this.stopTimer();
    this.freezeActiveTimer();
    if (this.engineModeActive && this.engine) {
      this.engine.stop();
      this.finalizeMonoFusionSession();
      this.disposeEngine();
      this.cleanupStream();
      return;
    }

    const hasHook = Boolean(window.__THIRAN_MEMBER2_ENGINE__?.analyzeFrame);
    const sportId = this.activeOptions?.sportId ?? 'sprint';
    const protocolId = this.activeOptions?.protocolId ?? 'proto_sprint_drive';

    if (!hasHook || this.framesAnalyzed < 6) {
      this.currentState = 'insufficient_evidence';
      this.emit({
        state: 'insufficient_evidence',
        reasonCodes: hasHook ? ['PARTIAL_OCCLUSION'] : ['ENGINE_UNAVAILABLE'],
        elapsedMs: this.elapsedMs,
        progressPercent: 100,
        receipt: {
          sessionId: `live-${sportId}-${Date.now()}`,
          protocolId,
          sportId,
          source: 'live',
          startedAt: new Date(Date.now() - this.elapsedMs).toISOString(),
          completedAt: new Date().toISOString(),
          durationMs: this.elapsedMs,
          framesAnalyzed: this.framesAnalyzed,
          readinessScore: hasHook ? 48 : 0,
          qualityTier: 'insufficient',
          summaryKey: 'reasons.ENGINE_UNAVAILABLE',
          fallbackSummary:
            'Camera stream was checked locally. No pose frames reached inference threshold.',
          observations: [],
          timeline: [],
          reasonCodes: hasHook ? ['PARTIAL_OCCLUSION'] : ['ENGINE_UNAVAILABLE'],
          landmarksSequence: SAMPLE_SPRINT_FRAMES.slice(0, 4),
          diagnostics: {
            adapterId: this.id,
            engineConnected: this.engineModeActive,
            framesCaptured: this.framesAnalyzed,
          },
        },
      });
    } else {
      this.currentState = 'complete';
      this.emit({
        state: 'complete',
        reasonCodes: ['READY_OK'],
        elapsedMs: this.elapsedMs,
        progressPercent: 100,
      });
    }
    this.cleanupStream();
  }

  private finalizeMonoFusionSession(): void {
    const sportId = this.activeOptions?.sportId ?? 'squat';
    const protocolId = this.activeOptions?.protocolId ?? 'proto_squat_depth';
    const counts = this.getPreservedCounts();
    const validReps = counts.validCount;
    const invalidReps = counts.invalidCount;
    const unassessable = counts.unassessableCount;
    const hasUsablePose = this.recordedFrames.length >= 4;

    const mistakeEvents = this.exerciseEvents.filter((ev) => ev.status !== 'VALID');
    const mistakeCount = mistakeEvents.length;

    const describeMistake = (
      code: string,
      ts: number,
      metrics?: Record<string, number | null>
    ): string => describeMistakeCode(code, ts, metrics);

    const timeline: TimelineMarker[] = this.exerciseEvents.map((ev, i) => {
      const code = ev.reasonCodes[0];
      return {
        id: ev.id || `mf-tl-${i + 1}`,
        timestampMs: Math.round(ev.timestampMs),
        phaseKey: ev.status === 'VALID' ? 'samples.phaseDrive' : code ? `reasons.${code}` : 'samples.phaseStart',
        fallbackLabel:
          ev.status === 'VALID'
            ? `Valid rep (${ev.kind})`
            : code
              ? describeMistake(code, ev.timestampMs, ev.metrics)
              : `${ev.kind} · ${ev.status}`,
        status: ev.status === 'VALID' ? 'good' : 'attention',
      };
    });

    const observations: ObservationItem[] = this.exerciseEvents.map((ev, i) => {
      const rawCode = ev.reasonCodes[0] ?? 'READY_OK';
      const mappedCode = mapMonoFusionReason(rawCode);
      const isMistake = ev.status !== 'VALID';
      const engineExplanation = describeMistake(rawCode, ev.timestampMs, ev.metrics);
      return {
        id: `mf-obs-${i + 1}`,
        timestampMs: Math.round(ev.timestampMs),
        labelKey: isMistake ? `reasons.${rawCode}` : 'samples.phaseDrive',
        fallbackLabel: isMistake
          ? `${ev.kind} mistake (${rawCode})`
          : `${ev.kind} · Valid rep`,
        summaryKey: isMistake ? `reasons.${rawCode}` : 'reasons.READY_OK',
        fallbackSummary: isMistake ? engineExplanation : 'Clean movement cycle completed.',
        confidence: ev.status === 'VALID' ? 0.92 : 0.72,
        severity: ev.status === 'VALID' ? 'positive' : 'caution',
        metrics: {
          status: ev.status,
          code: mappedCode,
        },
      };
    });

    const rawReasons = this.lastSnapshot?.reasons ?? [];
    const reasonCodes: ReadinessReasonCode[] = rawReasons.length
      ? rawReasons.map(mapMonoFusionReason)
      : hasUsablePose
        ? ['READY_OK']
        : ['PARTIAL_OCCLUSION'];

    const engineMessage =
      validReps > 0 && mistakeCount === 0
        ? `MonoFusion analyzed ${this.framesAnalyzed} frames: ${validReps} valid rep${validReps === 1 ? '' : 's'} with 0 mistakes.`
        : validReps > 0 || mistakeCount > 0
          ? `MonoFusion analyzed ${this.framesAnalyzed} frames: ${validReps} valid rep${validReps === 1 ? '' : 's'}, ${mistakeCount} mistake${mistakeCount === 1 ? '' : 's'} flagged below.`
          : hasUsablePose
            ? `MonoFusion analyzed ${this.framesAnalyzed} frames (${this.lastSnapshot?.posture ?? 'pose tracked'}). No complete repetitions observed yet.`
            : `MonoFusion could not detect enough full-body pose frames (${this.framesAnalyzed} frames analyzed).`;

    const receipt: EvidenceReceipt = {
      sessionId: `monofusion-${sportId}-${Date.now()}`,
      protocolId,
      sportId,
      source: 'live',
      startedAt: new Date(this.sessionStartWallMs).toISOString(),
      completedAt: new Date().toISOString(),
      durationMs: Math.max(500, this.elapsedMs),
      framesAnalyzed: this.framesAnalyzed,
      readinessScore: hasUsablePose ? Math.min(98, 72 + validReps * 6) : 35,
      qualityTier: hasUsablePose ? 'sufficient' : 'insufficient',
      summaryKey: hasUsablePose ? 'reasons.READY_OK' : 'reasons.PARTIAL_OCCLUSION',
      fallbackSummary: engineMessage,
      observations,
      timeline,
      reasonCodes,
      landmarksSequence: this.recordedFrames.length ? this.recordedFrames : SAMPLE_SPRINT_FRAMES.slice(0, 4),
      diagnostics: {
        adapterId: this.id,
        engine: 'MonoFusion',
        engineMessage,
        ruleMode: this.activeOptions?.ruleMode ?? 'practice',
        validReps,
        invalidReps,
        mistakesCount: mistakeCount,
        unassessableCount: unassessable,
        lighting: this.lastSnapshot?.lighting?.status ?? 'unknown',
        posture: this.lastSnapshot?.posture ?? 'unknown',
        executionPath: this.lastSnapshot?.executionPath ?? 'monofusion',
      },
    };

    this.currentState = hasUsablePose ? 'complete' : 'insufficient_evidence';
    this.emit({
      state: this.currentState,
      reasonCodes,
      elapsedMs: this.elapsedMs,
      progressPercent: 100,
      receipt,
    });
  }

  subscribe(listener: (event: VisionEngineEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  dispose(): void {
    this.stopTimer();
    this.disposeEngine();
    this.cleanupStream();
    this.listeners.clear();
    this.telemetryListeners.clear();
  }

  private runFallbackCaptureTimer(): void {
    this.stopTimer();
    const interval = this.activeOptions?.lowPowerMode ? 250 : 150;
    this.timerId = window.setInterval(() => {
      this.elapsedMs += interval;
      this.framesAnalyzed += 1;
      const progressPercent = Math.min(100, Math.round((this.elapsedMs / 5000) * 100));
      this.emit({
        state: 'active',
        reasonCodes: this.activeOptions?.lowPowerMode
          ? ['READY_OK', 'LOW_POWER_SUGGESTED']
          : ['READY_OK'],
        elapsedMs: this.elapsedMs,
        progressPercent,
      });
      if (this.elapsedMs >= 5000) {
        this.stopSession();
      }
    }, interval);
  }

  private stopTimer(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private cleanupStream(): void {
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.removeEventListener('ended', this.handleTrackEnded);
        track.stop();
      }
      this.stream = null;
    }
  }

  private emit(event: VisionEngineEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }
}

export function createLiveVisionAdapter(): LiveVisionAdapter {
  return new LiveVisionAdapter();
}
