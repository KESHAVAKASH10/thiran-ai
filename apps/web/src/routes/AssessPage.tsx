import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  BatteryCharging,
  Box,
  Camera,
  CheckCircle2,
  CircleDot,
  Clock,
  FileSearch,
  Pause,
  PauseCircle,
  Play,
  PlayCircle,
  RotateCcw,
  ScanEye,
  ShieldAlert,
  Sparkles,
  Square,
  Timer,
  Trophy,
  Upload,
  VideoOff,
  Volume2,
  VolumeX,
  type LucideIcon,
} from 'lucide-react';
import type {
  AssessmentEntryMode,
  AssessmentRuleMode,
  AssessmentState,
  EvidenceReceipt,
  LandmarkFrame,
  ObservationItem,
  PracticeLevel,
  VisionEngineAdapter,
  VisionEngineCapabilities,
  VisionEngineEvent,
} from '@thiran/contracts';
import type { LiveVisionAdapter, MonoFusionLiveTelemetry } from '@/adapters/liveVisionAdapter';
import {
  MediaPipeMalpracticeGuard,
  getMalpracticeAlertText,
  type MalpracticeGuardStatus,
  type MalpracticeViolation,
} from '@/adapters/malpracticeGuard';
import { SampleVisionAdapter } from '@/adapters/sampleVisionAdapter';
import { contentCatalogAdapter } from '@/adapters/contentCatalogAdapter';
import { createSampleReceipt, getFramesForProtocol, SAMPLE_SPRINT_FRAMES } from '@/adapters/sampleData';
import { adaptReceiptToVisualization } from '@/adapters/visualizationAdapter';
import { playValidRepChime } from '@/adapters/celebrationSound';
import { saveOfflineScore } from '@/adapters/offlineScoreDb';
import { speakVoiceInstruction, stopVoiceCoach } from '@/adapters/voiceCoach';
import { BatteryQuickPractice } from '@/components/assess/BatteryQuickPractice';
import { CelebrationCard, formatGoalDuration } from '@/components/assess/CelebrationCard';
import { IntegrityCalibrationPanel } from '@/components/assess/IntegrityCalibrationPanel';
import { VideoReviewToolbar } from '@/components/assess/VideoReviewToolbar';
import { ROUTE_THEMES } from '@/themes/routeThemes';
import { sessionStorageAdapter } from '@/adapters/sessionStorageAdapter';
import { MovementExplorer2D } from '@/components/visualization/MovementExplorer2D';
import { MotionTimeline } from '@/components/visualization/MotionTimeline';
import { useMovementPlayback } from '@/components/visualization/useMovementPlayback';
import { ProEvidenceDrawer } from '@/components/assess/ProEvidenceDrawer';
import { Button } from '@/components/ui/Button';
import { TabsList, TabsRoot, TabsTrigger } from '@/components/ui/Tabs';
import { useAppContext } from '@/context/AppContext';
import { translateReasonCode } from '@/i18n';
import { cn } from '@/lib/cn';

const LazyDigitalTwin3D = React.lazy(() => import('@/components/visualization/DigitalTwin3D'));

const ASSESS_THEME_STYLE = {
  '--bg': ROUTE_THEMES.assess.bg,
  '--surface': ROUTE_THEMES.assess.surface,
  '--surface-elevated': ROUTE_THEMES.assess.surfaceElevated,
  '--text': ROUTE_THEMES.assess.text,
  '--text-muted': ROUTE_THEMES.assess.textMuted,
  '--border': ROUTE_THEMES.assess.border,
  '--accent': ROUTE_THEMES.assess.accent,
  '--on-accent': ROUTE_THEMES.assess.onAccent,
  '--focus-ring': ROUTE_THEMES.assess.focusRing,
  '--status-positive': ROUTE_THEMES.assess.statusPositive,
  '--status-warning': ROUTE_THEMES.assess.statusWarning,
  '--status-danger': ROUTE_THEMES.assess.statusDanger,
} as React.CSSProperties;

interface Viewer3DErrorBoundaryProps {
  onError: () => void;
  children: React.ReactNode;
}

interface Viewer3DErrorBoundaryState {
  hasError: boolean;
}

class Viewer3DErrorBoundary extends React.Component<
  Viewer3DErrorBoundaryProps,
  Viewer3DErrorBoundaryState
> {
  constructor(props: Viewer3DErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): Viewer3DErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

interface StateVisualMeta {
  icon: LucideIcon;
  badgeClass: string;
  borderClass: string;
}

const STATE_META: Record<AssessmentState, StateVisualMeta> = {
  idle: {
    icon: CircleDot,
    badgeClass: 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)]',
    borderClass: 'border-[var(--border)]',
  },
  requesting_permission: {
    icon: Camera,
    badgeClass: 'border-[var(--accent)]/60 bg-[var(--accent)]/15 text-[var(--accent)]',
    borderClass: 'border-[var(--accent)]/60',
  },
  permission_denied: {
    icon: ShieldAlert,
    badgeClass: 'border-[var(--status-danger)]/60 bg-[var(--status-danger)]/15 text-[var(--status-danger)]',
    borderClass: 'border-[var(--status-danger)]/60',
  },
  camera_unavailable: {
    icon: VideoOff,
    badgeClass: 'border-[var(--status-warning)]/60 bg-[var(--status-warning)]/15 text-[var(--status-warning)]',
    borderClass: 'border-[var(--status-warning)]/60',
  },
  checking_setup: {
    icon: ScanEye,
    badgeClass: 'border-[var(--status-warning)]/60 bg-[var(--status-warning)]/15 text-[var(--status-warning)]',
    borderClass: 'border-[var(--status-warning)]/60',
  },
  ready: {
    icon: CheckCircle2,
    badgeClass: 'border-[var(--status-positive)]/60 bg-[var(--status-positive)]/15 text-[var(--status-positive)]',
    borderClass: 'border-[var(--status-positive)]/60',
  },
  active: {
    icon: Activity,
    badgeClass: 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]',
    borderClass: 'border-[var(--accent)]',
  },
  interrupted: {
    icon: PauseCircle,
    badgeClass: 'border-[var(--status-warning)]/60 bg-[var(--status-warning)]/15 text-[var(--status-warning)]',
    borderClass: 'border-[var(--status-warning)]/60',
  },
  ready_to_resume: {
    icon: PlayCircle,
    badgeClass: 'border-[var(--status-positive)]/60 bg-[var(--status-positive)]/15 text-[var(--status-positive)]',
    borderClass: 'border-[var(--status-positive)]/60',
  },
  complete: {
    icon: CheckCircle2,
    badgeClass: 'border-[var(--status-positive)]/60 bg-[var(--status-positive)]/15 text-[var(--status-positive)]',
    borderClass: 'border-[var(--status-positive)]/60',
  },
  insufficient_evidence: {
    icon: AlertTriangle,
    badgeClass: 'border-[var(--status-warning)]/60 bg-[var(--status-warning)]/15 text-[var(--status-warning)]',
    borderClass: 'border-[var(--status-warning)]/60',
  },
  error: {
    icon: AlertOctagon,
    badgeClass: 'border-[var(--status-danger)]/60 bg-[var(--status-danger)]/15 text-[var(--status-danger)]',
    borderClass: 'border-[var(--status-danger)]/60',
  },
};

const LIVE_CAMERA_SPORT_IDS = new Set(['sprint', 'squat', 'pushup', 'pullup', 'vertical_jump']);

export function AssessPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    preferences,
    effectiveReducedMotion,
    setLowPowerMode,
    setAudioCuesEnabled,
    recoverableSession,
    assessment,
    setAssessment,
    resetAssessment,
    saveCompletedOrPausedSession,
  } = useAppContext();

  const sports = useMemo(() => contentCatalogAdapter.getSports(), []);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [show3D, setShow3D] = useState(false);
  const [checking3D, setChecking3D] = useState(false);
  const [viewer3DUnavailable, setViewer3DUnavailable] = useState(false);
  const [autoPilotEnabled, setAutoPilotEnabled] = useState(false);
  const [countdownSec, setCountdownSec] = useState<number | null>(null);
  const [liveStream, setLiveStream] = useState<MediaStream | null>(null);
  const [selectedObservationId, setSelectedObservationId] = useState<string | null>(null);
  const [inspectedFrame, setInspectedFrame] = useState<LandmarkFrame | null>(null);
  const [highlightedJoints, setHighlightedJoints] = useState<string[]>([]);
  const [liveTelemetry, setLiveTelemetry] = useState<MonoFusionLiveTelemetry | null>(null);
  const [malpracticeGuardStatus, setMalpracticeGuardStatus] =
    useState<MalpracticeGuardStatus>('idle');
  const [malpracticeViolation, setMalpracticeViolation] = useState<MalpracticeViolation | null>(null);
  const malpracticeGuardRef = useRef<MediaPipeMalpracticeGuard | null>(null);
  const [celebrationOpen, setCelebrationOpen] = useState(false);
  const [celebrationMode, setCelebrationMode] = useState<'goal' | 'session'>('goal');
  const [repPopBanner, setRepPopBanner] = useState<{ count: number; seq: number } | null>(null);
  const goalCelebratedRef = useRef(false);
  const sessionCelebratedKeyRef = useRef<string | null>(null);
  const finalVoiceKeyRef = useRef<string | null>(null);
  const lastMistakeSpokenSeqRef = useRef(0);
  const lastValidSpokenSeqRef = useRef(0);
  const repPopTimerRef = useRef<number | null>(null);
  const preservedCountsRef = useRef<{
    validCount: number;
    invalidCount: number;
    unassessableCount: number;
  } | null>(null);

  const vizPayload = useMemo(
    () =>
      adaptReceiptToVisualization(
        assessment.receipt,
        assessment.sportId,
        assessment.protocolId,
        {
          source: assessment.source,
          liveFrame: assessment.currentFrame,
        }
      ),
    [assessment.receipt, assessment.sportId, assessment.protocolId, assessment.source, assessment.currentFrame]
  );

  const playback = useMovementPlayback(vizPayload, { initialPlaying: false });
  const selectEvidence = playback.selectEvidence;

  const sampleAdapterRef = useRef<SampleVisionAdapter | null>(null);
  const liveAdapterRef = useRef<LiveVisionAdapter | null>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoFileInputRef = useRef<HTMLInputElement | null>(null);
  const telemetryUnsubRef = useRef<(() => void) | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);
  const assessmentRef = useRef(assessment);
  const lastSavedKeyRef = useRef<string | null>(null);
  const lastHandledSearchRef = useRef<string | null>(null);

  useEffect(() => {
    assessmentRef.current = assessment;
  }, [assessment]);

  const stopCountdown = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdownSec(null);
  }, []);

  const cleanupMediaStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setLiveStream(null);
  }, []);

  const getSampleAdapter = useCallback((): SampleVisionAdapter => {
    if (!sampleAdapterRef.current) {
      sampleAdapterRef.current = new SampleVisionAdapter();
    }
    return sampleAdapterRef.current;
  }, []);

  const getActiveAdapter = useCallback((): VisionEngineAdapter => {
    if (assessmentRef.current.source === 'live' && liveAdapterRef.current) {
      return liveAdapterRef.current;
    }
    return getSampleAdapter();
  }, [getSampleAdapter]);

  const handleEngineEvent = useCallback(
    (event: VisionEngineEvent) => {
      if (!isMountedRef.current) return;

      const prev = assessmentRef.current;
      const nextSession = {
        ...prev,
        state: event.state,
        reasonCodes: event.reasonCodes,
        currentFrame: event.currentFrame ?? prev.currentFrame,
        elapsedMs: event.elapsedMs,
        progressPercent: event.progressPercent,
        receipt: event.receipt ?? prev.receipt,
        errorMessage: event.fallbackError,
      };

      assessmentRef.current = nextSession;
      setAssessment(nextSession);

      if (event.state === 'complete' || event.state === 'insufficient_evidence') {
        if (prev.source === 'live') {
          cleanupMediaStream();
        }
      }

      if (
        event.state === 'complete' ||
        event.state === 'insufficient_evidence' ||
        event.state === 'interrupted'
      ) {
        const saveKey = `${nextSession.sessionId}:${event.state}:${event.receipt?.sessionId ?? event.elapsedMs}`;
        if (lastSavedKeyRef.current !== saveKey) {
          lastSavedKeyRef.current = saveKey;
          saveCompletedOrPausedSession(nextSession, event.state === 'interrupted');
        }
      }
    },
    [cleanupMediaStream, saveCompletedOrPausedSession, setAssessment]
  );

  const attachAdapterSubscription = useCallback(
    (adapter: VisionEngineAdapter) => {
      unsubscribeRef.current?.();
      unsubscribeRef.current = adapter.subscribe(handleEngineEvent);
    },
    [handleEngineEvent]
  );

  // MediaPipe live electronic-device & malpractice guard (stops test immediately on phone/screen/multi-person)
  useEffect(() => {
    const video = videoRef.current;
    const shouldMonitor =
      Boolean(liveStream) &&
      Boolean(video) &&
      assessment.source === 'live' &&
      !malpracticeViolation &&
      (assessment.state === 'active' ||
        assessment.state === 'ready' ||
        assessment.state === 'checking_setup');

    if (!shouldMonitor || !video) {
      malpracticeGuardRef.current?.stopMonitoring();
      return;
    }

    if (!malpracticeGuardRef.current) {
      malpracticeGuardRef.current = new MediaPipeMalpracticeGuard();
    }

    malpracticeGuardRef.current.start(video, {
      onStatus: (st) => {
        if (isMountedRef.current) setMalpracticeGuardStatus(st);
      },
      onViolation: (violation) => {
        if (!isMountedRef.current) return;
        stopCountdown();
        try {
          liveAdapterRef.current?.dispose();
          liveAdapterRef.current = null;
        } catch {
          // ignore
        }
        // Stop live camera tracks immediately so no further valid reps can be counted
        cleanupMediaStream();
        const alertText = getMalpracticeAlertText(violation, preferences.language);
        setMalpracticeViolation(violation);
        setAssessment((prev) => ({
          ...prev,
          state: 'error',
          reasonCodes: [violation.code],
          errorMessage: alertText,
        }));
        speakVoiceInstruction(alertText, preferences.language, preferences.audioCuesEnabled, {
          priority: true,
        });
      },
    });

    return () => {
      malpracticeGuardRef.current?.stopMonitoring();
    };
  }, [
    liveStream,
    assessment.source,
    assessment.state,
    malpracticeViolation,
    preferences.language,
    preferences.audioCuesEnabled,
    setAssessment,
    stopCountdown,
    cleanupMediaStream,
  ]);

  useEffect(() => {
    return () => {
      malpracticeGuardRef.current?.dispose();
      malpracticeGuardRef.current = null;
    };
  }, []);

  // Sync MediaStream onto <video> when live camera is active
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (liveStream) {
      video.srcObject = liveStream;
      void video.play().catch(() => {
        // Ignore autoplay promise rejections in headless browsers
      });
    } else {
      video.srcObject = null;
    }
  }, [liveStream]);

  // Clean up all adapters, streams, timers, and 3D viewer on unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopCountdown();
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
      telemetryUnsubRef.current?.();
      telemetryUnsubRef.current = null;
      sampleAdapterRef.current?.dispose();
      sampleAdapterRef.current = null;
      liveAdapterRef.current?.dispose();
      liveAdapterRef.current = null;
      cleanupMediaStream();
      stopVoiceCoach();
      setShow3D(false);
    };
  }, [cleanupMediaStream, stopCountdown]);

  const startSampleReadiness = useCallback(
    async (sportId: string, protocolId: string) => {
      stopCountdown();
      cleanupMediaStream();
      liveAdapterRef.current?.dispose();
      liveAdapterRef.current = null;

      const adapter = getSampleAdapter();
      attachAdapterSubscription(adapter);

      selectEvidence(null);
      setSelectedObservationId(null);
      setInspectedFrame(null);
      setHighlightedJoints([]);

      const initialSession = {
        ...assessmentRef.current,
        sessionId: `sample-${sportId}-${Date.now()}`,
        sportId,
        protocolId,
        source: 'sample' as const,
        state: 'checking_setup' as const,
        reasonCodes: ['HOLD_START_POSE'],
        currentFrame: getFramesForProtocol(protocolId)[0],
        elapsedMs: 0,
        progressPercent: 0,
        receipt: null,
        errorMessage: undefined,
      };
      assessmentRef.current = initialSession;
      setAssessment(initialSession);

      await adapter.checkReadiness();
    },
    [attachAdapterSubscription, cleanupMediaStream, getSampleAdapter, selectEvidence, setAssessment, stopCountdown]
  );

  // Read optional URL query params on entry (?sport=&protocol=&mode=sample&stage=evidence&resume=1)
  useEffect(() => {
    const searchStr = searchParams.toString();
    if (lastHandledSearchRef.current === searchStr) return;
    lastHandledSearchRef.current = searchStr;

    const sportParam = searchParams.get('sport');
    const protocolParam = searchParams.get('protocol');
    const modeParam = searchParams.get('mode');
    const stageParam = searchParams.get('stage');
    const resumeParam = searchParams.get('resume');
    const goalParam = searchParams.get('goal');
    const levelParam = searchParams.get('level');
    const ruleModeParam = searchParams.get('ruleMode');

    const parsedGoal = goalParam ? Number(goalParam) : undefined;
    const resolvedGoal = parsedGoal && Number.isFinite(parsedGoal) && parsedGoal > 0 ? Math.round(parsedGoal) : undefined;
    const resolvedLevel: PracticeLevel | undefined =
      levelParam === 'beginner' || levelParam === 'advanced' ? levelParam : undefined;
    const resolvedRuleMode: AssessmentRuleMode =
      ruleModeParam === 'strict' ? 'strict' : 'practice';

    const matchedSport =
      sports.find((s) => s.id === sportParam || s.slug === sportParam) ??
      sports.find((s) => s.protocolId === protocolParam) ??
      sports[0];

    const resolvedSportId = matchedSport?.id ?? 'sprint';
    const resolvedProtocolId = protocolParam || matchedSport?.protocolId || 'proto_sprint_drive';

    if (resumeParam === '1' && recoverableSession) {
      stopCountdown();
      cleanupMediaStream();
      const restoredReceipt = recoverableSession.receipt ?? null;
      const restoredFrame =
        restoredReceipt?.landmarksSequence?.[0] ?? SAMPLE_SPRINT_FRAMES[0];
      const resumed = {
        sessionId: recoverableSession.id,
        sportId: recoverableSession.sportId,
        protocolId: recoverableSession.protocolId,
        source: (recoverableSession.source === 'personal' ? 'live' : 'sample') as 'sample' | 'live',
        entryMode: recoverableSession.entryMode,
        ruleMode: recoverableSession.ruleMode ?? ('practice' as AssessmentRuleMode),
        goalReps: recoverableSession.goalReps,
        practiceLevel: recoverableSession.practiceLevel,
        state: 'interrupted' as const,
        reasonCodes: restoredReceipt?.reasonCodes ?? ['PARTIAL_OCCLUSION'],
        currentFrame: restoredFrame,
        elapsedMs: restoredReceipt?.durationMs ?? 0,
        progressPercent: 45,
        receipt: restoredReceipt,
      };
      if (restoredReceipt?.diagnostics) {
        preservedCountsRef.current = {
          validCount: Number(restoredReceipt.diagnostics.validReps ?? 0),
          invalidCount: Number(restoredReceipt.diagnostics.invalidReps ?? 0),
          unassessableCount: Number(restoredReceipt.diagnostics.unassessableCount ?? 0),
        };
      }
      assessmentRef.current = resumed;
      setAssessment(resumed);
      return;
    }

    if (stageParam === 'evidence') {
      stopCountdown();
      cleanupMediaStream();
      const receipt: EvidenceReceipt = createSampleReceipt(resolvedSportId, resolvedProtocolId);
      const completed = {
        ...assessmentRef.current,
        sessionId: receipt.sessionId,
        sportId: resolvedSportId,
        protocolId: resolvedProtocolId,
        source: 'sample' as const,
        state: 'complete' as const,
        reasonCodes: receipt.reasonCodes,
        currentFrame:
          receipt.landmarksSequence[receipt.landmarksSequence.length - 1] ?? SAMPLE_SPRINT_FRAMES[0],
        elapsedMs: receipt.durationMs,
        progressPercent: 100,
        receipt,
      };
      assessmentRef.current = completed;
      setAssessment(completed);
      const saveKey = `${completed.sessionId}:complete:${receipt.sessionId}`;
      if (lastSavedKeyRef.current !== saveKey) {
        lastSavedKeyRef.current = saveKey;
        saveCompletedOrPausedSession(completed, false);
      }
      return;
    }

    if (modeParam === 'sample') {
      void startSampleReadiness(resolvedSportId, resolvedProtocolId);
      return;
    }

    if (sportParam || protocolParam || resolvedGoal || ruleModeParam || resolvedLevel) {
      setAssessment((prev) => ({
        ...prev,
        sportId: resolvedSportId,
        protocolId: resolvedProtocolId,
        ruleMode: ruleModeParam ? resolvedRuleMode : prev.ruleMode,
        goalReps: resolvedGoal ?? prev.goalReps,
        practiceLevel: resolvedLevel ?? prev.practiceLevel,
        goalCompleted: false,
        goalDurationMs: undefined,
      }));
    }
  }, [
    cleanupMediaStream,
    recoverableSession,
    saveCompletedOrPausedSession,
    searchParams,
    setAssessment,
    sports,
    startSampleReadiness,
    stopCountdown,
  ]);

  const capabilities: VisionEngineCapabilities = useMemo(() => {
    if (assessment.source === 'live') {
      if (liveAdapterRef.current) {
        return liveAdapterRef.current.getCapabilities();
      }
      return {
        mode: 'live',
        available: typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia),
        supportsAutoPilot: false,
        supportsLowPowerMode: true,
        connectionStatus: 'connected',
        statusNoteKey: 'assess.adapterStatusMonoFusionConnected',
      };
    }
    return getSampleAdapter().getCapabilities();
  }, [assessment.source, getSampleAdapter]);

  const beginCaptureNow = useCallback(async () => {
    stopCountdown();
    selectEvidence(null);
    setSelectedObservationId(null);
    setInspectedFrame(null);
    setHighlightedJoints([]);

    const current = assessmentRef.current;
    const adapter = getActiveAdapter();
    attachAdapterSubscription(adapter);

    await adapter.startSession({
      sportId: current.sportId,
      protocolId: current.protocolId,
      lowPowerMode: preferences.lowPowerMode,
      autoPilot: capabilities.supportsAutoPilot ? autoPilotEnabled : false,
      ruleMode: current.ruleMode,
      goalReps: current.goalReps,
      practiceLevel: current.practiceLevel,
      initialCounts: preservedCountsRef.current ?? undefined,
      videoElement: videoRef.current,
      stream: streamRef.current,
    });
  }, [
    attachAdapterSubscription,
    autoPilotEnabled,
    capabilities.supportsAutoPilot,
    getActiveAdapter,
    preferences.lowPowerMode,
    selectEvidence,
    stopCountdown,
  ]);

  // AutoPilot hands-free countdown ONLY when adapter supportsAutoPilot is true
  useEffect(() => {
    if (
      assessment.state === 'ready' &&
      capabilities.supportsAutoPilot &&
      autoPilotEnabled &&
      countdownTimerRef.current === null
    ) {
      let remaining = 3;
      setCountdownSec(remaining);
      countdownTimerRef.current = window.setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          stopCountdown();
          void beginCaptureNow();
        } else {
          setCountdownSec(remaining);
        }
      }, 1000);
    } else if (assessment.state !== 'ready' && countdownTimerRef.current !== null) {
      stopCountdown();
    }
  }, [
    assessment.state,
    autoPilotEnabled,
    beginCaptureNow,
    capabilities.supportsAutoPilot,
    stopCountdown,
  ]);

  const handleOpenCameraSetup = useCallback(async () => {
    stopCountdown();
    sampleAdapterRef.current?.dispose();
    sampleAdapterRef.current = null;
    cleanupMediaStream();

    selectEvidence(null);
    setSelectedObservationId(null);
    setInspectedFrame(null);
    setHighlightedJoints([]);

    const prevConsent = sessionStorageAdapter.getConsent();
    sessionStorageAdapter.saveConsent({
      ...prevConsent,
      cameraPermissionPrompted: true,
      updatedAt: new Date().toISOString(),
    });

    const current = assessmentRef.current;
    const nextSession = {
      ...current,
      sessionId: `live-${current.sportId}-${Date.now()}`,
      source: 'live' as const,
      state: 'requesting_permission' as const,
      reasonCodes: [],
      elapsedMs: 0,
      progressPercent: 0,
      receipt: null,
      errorMessage: undefined,
    };
    assessmentRef.current = nextSession;
    setAssessment(nextSession);

    try {
      const { createLiveVisionAdapter } = await import('@/adapters/liveVisionAdapter');
      if (!isMountedRef.current) return;

      liveAdapterRef.current?.dispose();
      const adapter = createLiveVisionAdapter();
      liveAdapterRef.current = adapter;
      telemetryUnsubRef.current?.();
      telemetryUnsubRef.current = adapter.subscribeTelemetry((telemetry) => {
        if (isMountedRef.current) {
          setLiveTelemetry(telemetry);
        }
      });
      attachAdapterSubscription(adapter);

      const { stream } = await adapter.requestCameraStream();
      if (!isMountedRef.current || assessmentRef.current.source !== 'live') {
        adapter.dispose();
        if (stream) {
          for (const track of stream.getTracks()) track.stop();
        }
        return;
      }

      if (stream) {
        streamRef.current = stream;
        setLiveStream(stream);
        await adapter.checkReadiness(videoRef.current);
      }
    } catch {
      if (!isMountedRef.current) return;
      setAssessment((prev) => ({
        ...prev,
        state: 'error',
        reasonCodes: ['ENGINE_UNAVAILABLE'],
      }));
    }
  }, [attachAdapterSubscription, cleanupMediaStream, selectEvidence, setAssessment, stopCountdown]);

  const handleRetrySetup = useCallback(() => {
    if (assessmentRef.current.source === 'live') {
      void handleOpenCameraSetup();
    } else {
      void startSampleReadiness(
        assessmentRef.current.sportId,
        assessmentRef.current.protocolId
      );
    }
  }, [handleOpenCameraSetup, startSampleReadiness]);

  const handlePauseSession = useCallback(() => {
    stopCountdown();
    getActiveAdapter().pauseSession('PARTIAL_OCCLUSION');
  }, [getActiveAdapter, stopCountdown]);

  const handleStopSession = useCallback(() => {
    stopCountdown();
    getActiveAdapter().stopSession();
  }, [getActiveAdapter, stopCountdown]);

  const handleSimulateInterruption = useCallback(() => {
    stopCountdown();
    getActiveAdapter().pauseSession('PARTIAL_OCCLUSION');
  }, [getActiveAdapter, stopCountdown]);

  const handleSimulateInsufficient = useCallback(() => {
    stopCountdown();
    if (assessmentRef.current.source === 'sample') {
      const adapter = getSampleAdapter();
      attachAdapterSubscription(adapter);
      adapter.simulateInsufficientEvidence();
    }
  }, [attachAdapterSubscription, getSampleAdapter, stopCountdown]);

  // When user presses Reduce motion, immediately stop any voice playback and dismiss celebration overlay
  useEffect(() => {
    if (effectiveReducedMotion) {
      stopVoiceCoach();
      setCelebrationOpen(false);
      setRepPopBanner(null);
    }
  }, [effectiveReducedMotion]);

  // Bilingual Voice Coach: speaks camera setup guidance AND unexpected pause instructions in Tamil or English
  // Automatically muted ONLY when Reduce motion is pressed (or voice manually turned off)
  const voiceActive = preferences.audioCuesEnabled && !effectiveReducedMotion;
  useEffect(() => {
    if (!voiceActive) return;
    const state = assessment.state;
    const primaryReason = assessment.reasonCodes[0];
    if (state === 'checking_setup') {
      const msg = primaryReason
        ? translateReasonCode(t, primaryReason)
        : t('assess.states.checking_setup.hint');
      speakVoiceInstruction(msg, preferences.language, true);
    } else if (state === 'ready') {
      speakVoiceInstruction(t('assess.states.ready.hint'), preferences.language, true);
    } else if (state === 'permission_denied' || state === 'camera_unavailable') {
      speakVoiceInstruction(t(`assess.states.${state}.hint`), preferences.language, true, {
        priority: true,
      });
    } else if (state === 'interrupted') {
      const pauseReason = primaryReason
        ? `${t('assess.states.interrupted.label')}. ${translateReasonCode(t, primaryReason)}`
        : t('assess.states.interrupted.hint');
      speakVoiceInstruction(pauseReason, preferences.language, true, { priority: true });
    } else if (state === 'ready_to_resume') {
      speakVoiceInstruction(t('assess.states.ready_to_resume.hint'), preferences.language, true, {
        priority: true,
      });
    }
  }, [assessment.state, assessment.reasonCodes, voiceActive, preferences.language, t]);

  // Real-time mistake VOICE announcement during live or recorded video practice
  useEffect(() => {
    if (!liveTelemetry) return;
    if (liveTelemetry.lastMistakeSeq > lastMistakeSpokenSeqRef.current) {
      lastMistakeSpokenSeqRef.current = liveTelemetry.lastMistakeSeq;
      if (!voiceActive || !liveTelemetry.lastMistakeMessage) return;
      const spokenText = liveTelemetry.lastMistakeMessage;
      speakVoiceInstruction(spokenText, preferences.language, true, { priority: true });
    }
  }, [liveTelemetry, voiceActive, preferences.language, t]);

  // Valid rep obtained during live or recorded video -> mini celebration pop + soft chime (suppressed on Reduce motion)
  useEffect(() => {
    if (!liveTelemetry) return;
    if (liveTelemetry.lastValidSeq > lastValidSpokenSeqRef.current) {
      lastValidSpokenSeqRef.current = liveTelemetry.lastValidSeq;
      if (effectiveReducedMotion || liveTelemetry.validCount <= 0) return;
      setRepPopBanner({ count: liveTelemetry.validCount, seq: liveTelemetry.lastValidSeq });
      playValidRepChime(true);
      if (repPopTimerRef.current !== null) {
        window.clearTimeout(repPopTimerRef.current);
      }
      repPopTimerRef.current = window.setTimeout(() => {
        setRepPopBanner(null);
      }, 1700);
    }
  }, [liveTelemetry, effectiveReducedMotion]);

  // Cleanup rep toast timer on unmount
  useEffect(() => {
    return () => {
      if (repPopTimerRef.current !== null) {
        window.clearTimeout(repPopTimerRef.current);
      }
    };
  }, []);

  // Goal completion detector -> pop crackers & rockets CelebrationCard + record exact duration
  useEffect(() => {
    const goal = assessment.goalReps;
    if (
      !goal ||
      goal <= 0 ||
      goalCelebratedRef.current ||
      !liveTelemetry ||
      assessment.state !== 'active'
    ) {
      return;
    }
    if (liveTelemetry.validCount >= goal) {
      goalCelebratedRef.current = true;
      const finishMs = assessment.elapsedMs;
      setAssessment((prev) => ({
        ...prev,
        goalCompleted: true,
        goalDurationMs: finishMs,
      }));
      if (!effectiveReducedMotion) {
        setCelebrationMode('goal');
        setCelebrationOpen(true);
        speakVoiceInstruction(
          t('celebration.voiceMessage', {
            goal,
            time: formatGoalDuration(finishMs),
          }),
          preferences.language,
          voiceActive,
          { priority: true }
        );
      }
    }
  }, [liveTelemetry, assessment.goalReps, assessment.state, assessment.elapsedMs, effectiveReducedMotion, voiceActive, preferences.language, setAssessment, t]);

  // End-of-session (live or recorded video): ALWAYS give voice feedback + show Big Greeting with crackers & rockets when ANY valid rep is obtained
  // Both celebration and voice are suppressed ONLY when Reduce motion is pressed
  useEffect(() => {
    if (
      assessment.source !== 'live' ||
      (assessment.state !== 'complete' && assessment.state !== 'insufficient_evidence')
    ) {
      return;
    }
    const receipt = assessment.receipt;
    const receiptValidReps =
      typeof receipt?.diagnostics?.validReps === 'number'
        ? receipt.diagnostics.validReps
        : 0;
    const validReps = liveTelemetry?.validCount ?? receiptValidReps;
    const key = `${assessment.sessionId}:${assessment.state}:${receipt?.sessionId ?? 'end'}:${validReps}`;
    const exerciseName = t(
      sports.find((s) => s.id === assessment.sportId)?.titleKey ?? assessment.sportId
    );
    const durationLabel = formatGoalDuration(assessment.goalDurationMs ?? assessment.elapsedMs);

    // 1. Persist numeric score-only record into offline-first IndexedDB (never raw video)
    if (sessionCelebratedKeyRef.current !== key) {
      void saveOfflineScore({
        id: `score-${assessment.sessionId}-${Date.now()}`,
        athleteId: 'local-session',
        athleteName: 'Local Athlete',
        district: 'Local',
        sportId: assessment.sportId,
        ruleMode: assessment.ruleMode,
        validReps,
        invalidReps: liveTelemetry?.invalidCount ?? 0,
        durationMs: assessment.goalDurationMs ?? assessment.elapsedMs,
        integrityScore: validReps > 0 ? 94 : 75,
        source: assessment.source === 'live' ? 'live' : 'sample',
        synced: false,
        createdAt: new Date().toISOString(),
      }).catch(() => {});
    }

    // 2. Show Big Greeting Celebration with crackers, rockets & sound if ANY valid rep obtained
    if (validReps >= 1 && !goalCelebratedRef.current && sessionCelebratedKeyRef.current !== key) {
      sessionCelebratedKeyRef.current = key;
      if (!effectiveReducedMotion) {
        setCelebrationMode(
          assessment.goalReps && validReps >= assessment.goalReps ? 'goal' : 'session'
        );
        setCelebrationOpen(true);
      }
    }

    // 2. Always deliver end-of-session VOICE feedback (suppressed only on Reduce motion)
    if (finalVoiceKeyRef.current !== key) {
      finalVoiceKeyRef.current = key;
      if (voiceActive) {
        const mistakeSummaries = (receipt?.observations ?? [])
          .filter((o) => o.severity === 'caution')
          .map((o) => o.fallbackSummary)
          .slice(0, 2);
        const mistakesText = mistakeSummaries.join('. ');
        const finalMsg =
          validReps > 0 && mistakeSummaries.length === 0
            ? t('celebration.voiceFinalValid', {
                reps: validReps,
                exercise: exerciseName,
                time: durationLabel,
              })
            : validReps > 0
              ? t('celebration.voiceFinalValidWithMistakes', {
                  reps: validReps,
                  exercise: exerciseName,
                  time: durationLabel,
                  mistakes: mistakesText,
                })
              : t('celebration.voiceFinalNoValid', {
                  mistakes: mistakesText,
                });
        speakVoiceInstruction(finalMsg, preferences.language, true, { priority: true });
      }
    }
  }, [
    assessment.source,
    assessment.state,
    assessment.sessionId,
    assessment.receipt,
    assessment.sportId,
    assessment.goalReps,
    assessment.goalDurationMs,
    assessment.elapsedMs,
    liveTelemetry,
    sports,
    effectiveReducedMotion,
    voiceActive,
    preferences.language,
    t,
  ]);

  const handleRecheckSetup = useCallback(async () => {
    stopCountdown();
    const current = assessmentRef.current;

    if (current.source === 'live') {
      const hasLiveTrack = Boolean(
        streamRef.current?.getVideoTracks().some((track) => track.readyState === 'live')
      );
      if (!hasLiveTrack || !liveAdapterRef.current) {
        if (liveAdapterRef.current) {
          preservedCountsRef.current = liveAdapterRef.current.getPreservedCounts();
        }
        const { createLiveVisionAdapter } = await import('@/adapters/liveVisionAdapter');
        if (!isMountedRef.current) return;
        liveAdapterRef.current?.dispose();
        const adapter = createLiveVisionAdapter();
        liveAdapterRef.current = adapter;
        telemetryUnsubRef.current?.();
        telemetryUnsubRef.current = adapter.subscribeTelemetry((telemetry) => {
          if (isMountedRef.current) {
            setLiveTelemetry(telemetry);
          }
        });
        attachAdapterSubscription(adapter);
        const { stream } = await adapter.requestCameraStream();
        if (!isMountedRef.current) return;
        if (!stream) return;
        streamRef.current = stream;
        setLiveStream(stream);
        await adapter.markReadyToResume();
        return;
      }
      attachAdapterSubscription(liveAdapterRef.current);
      await liveAdapterRef.current.markReadyToResume();
      return;
    }

    const adapter = getSampleAdapter();
    attachAdapterSubscription(adapter);
    await adapter.markReadyToResume();
  }, [attachAdapterSubscription, getSampleAdapter, stopCountdown]);

  const handleConfirmResume = useCallback(async () => {
    stopCountdown();
    const adapter = getActiveAdapter();
    attachAdapterSubscription(adapter);
    await adapter.resumeSession();
  }, [attachAdapterSubscription, getActiveAdapter, stopCountdown]);

  const handleAnalyzeVideoFile = useCallback(
    async (file: File) => {
      stopCountdown();
      sampleAdapterRef.current?.dispose();
      sampleAdapterRef.current = null;
      cleanupMediaStream();
      selectEvidence(null);
      setSelectedObservationId(null);
      setInspectedFrame(null);
      setHighlightedJoints([]);

      const current = assessmentRef.current;
      const nextSession = {
        ...current,
        sessionId: `video-${current.sportId}-${Date.now()}`,
        source: 'live' as const,
        state: 'checking_setup' as const,
        reasonCodes: ['HOLD_START_POSE'],
        elapsedMs: 0,
        progressPercent: 0,
        receipt: null,
        errorMessage: undefined,
      };
      assessmentRef.current = nextSession;
      setAssessment(nextSession);

      try {
        const { createLiveVisionAdapter } = await import('@/adapters/liveVisionAdapter');
        if (!isMountedRef.current) return;
        liveAdapterRef.current?.dispose();
        const adapter = createLiveVisionAdapter();
        liveAdapterRef.current = adapter;
        telemetryUnsubRef.current?.();
        telemetryUnsubRef.current = adapter.subscribeTelemetry((telemetry) => {
          if (isMountedRef.current) {
            setLiveTelemetry(telemetry);
          }
        });
        attachAdapterSubscription(adapter);
        await adapter.analyzeVideoFile(file, {
          sportId: current.sportId,
          protocolId: current.protocolId,
          lowPowerMode: preferences.lowPowerMode,
          videoElement: videoRef.current,
        });
      } catch {
        if (!isMountedRef.current) return;
        setAssessment((prev) => ({
          ...prev,
          state: 'error',
          reasonCodes: ['ENGINE_UNAVAILABLE'],
        }));
      }
    },
    [attachAdapterSubscription, cleanupMediaStream, preferences.lowPowerMode, selectEvidence, setAssessment, stopCountdown]
  );

  const handleReset = useCallback(() => {
    stopCountdown();
    unsubscribeRef.current?.();
    unsubscribeRef.current = null;
    telemetryUnsubRef.current?.();
    telemetryUnsubRef.current = null;
    setLiveTelemetry(null);
    setCelebrationOpen(false);
    setRepPopBanner(null);
    goalCelebratedRef.current = false;
    sessionCelebratedKeyRef.current = null;
    finalVoiceKeyRef.current = null;
    lastMistakeSpokenSeqRef.current = 0;
    lastValidSpokenSeqRef.current = 0;
    preservedCountsRef.current = null;
    stopVoiceCoach();
    sampleAdapterRef.current?.dispose();
    sampleAdapterRef.current = null;
    liveAdapterRef.current?.dispose();
    liveAdapterRef.current = null;
    cleanupMediaStream();
    setShow3D(false);
    setViewer3DUnavailable(false);
    selectEvidence(null);
    setSelectedObservationId(null);
    setInspectedFrame(null);
    setHighlightedJoints([]);
    lastSavedKeyRef.current = null;
    resetAssessment(assessmentRef.current.sportId, assessmentRef.current.protocolId);
  }, [cleanupMediaStream, resetAssessment, selectEvidence, stopCountdown]);

  const handleSelectExercise = useCallback(
    (nextSportId: string) => {
      const entry = sports.find((s) => s.id === nextSportId);
      if (!entry) return;
      const frames = getFramesForProtocol(entry.protocolId);
      setInspectedFrame(null);
      selectEvidence(null);
      setSelectedObservationId(null);
      setHighlightedJoints([]);
      setAssessment((prev) => ({
        ...prev,
        sportId: entry.id,
        protocolId: entry.protocolId,
        currentFrame: frames[0],
        receipt: prev.state === 'complete' ? createSampleReceipt(entry.id, entry.protocolId) : prev.receipt,
      }));
    },
    [selectEvidence, setAssessment, sports]
  );

  const handleProtocolChange = useCallback(
    (event: React.ChangeEvent<HTMLSelectElement>) => {
      handleSelectExercise(event.target.value);
    },
    [handleSelectExercise]
  );

  const handleModeChange = useCallback(
    (nextMode: string) => {
      if (nextMode !== 'quick' && nextMode !== 'guided') return;
      setAssessment((prev) => ({
        ...prev,
        entryMode: nextMode as AssessmentEntryMode,
      }));
    },
    [setAssessment]
  );

  const handleToggle3D = useCallback(async () => {
    if (show3D) {
      setShow3D(false);
      return;
    }
    setChecking3D(true);
    setViewer3DUnavailable(false);
    try {
      const mod = await import('@/adapters/viewer3dAdapter');
      if (!isMountedRef.current) return;
      if (!mod.detectWebGLSupport()) {
        setViewer3DUnavailable(true);
        setShow3D(false);
      } else {
        setShow3D(true);
      }
    } catch {
      if (!isMountedRef.current) return;
      setViewer3DUnavailable(true);
      setShow3D(false);
    } finally {
      if (isMountedRef.current) {
        setChecking3D(false);
      }
    }
  }, [show3D]);

  const handleSelectObservation = useCallback(
    (obs: ObservationItem) => {
      setSelectedObservationId(obs.id);
      setInspectedFrame(null);
      playback.pause();
      playback.seek(obs.timestampMs);
      setHighlightedJoints(obs.jointFocus ?? []);
    },
    [playback]
  );

  const activeFrame =
    assessment.state === 'active'
      ? assessment.currentFrame
      : inspectedFrame ?? playback.currentFrame ?? assessment.currentFrame ?? SAMPLE_SPRINT_FRAMES[0];
  const stateMeta = STATE_META[assessment.state];
  const StateIcon = stateMeta.icon;
  const isBusyTransition =
    assessment.state === 'active' ||
    assessment.state === 'checking_setup' ||
    assessment.state === 'requesting_permission';

  const guidedStep1Done = assessment.state !== 'idle';
  const guidedStep2Done =
    assessment.state === 'ready' ||
    assessment.state === 'active' ||
    assessment.state === 'interrupted' ||
    assessment.state === 'ready_to_resume' ||
    assessment.state === 'complete';
  const guidedStep3Done = assessment.state === 'complete';

  const showFramingGuide =
    assessment.state === 'checking_setup' ||
    assessment.state === 'ready' ||
    assessment.state === 'ready_to_resume';

  return (
    <div
      style={ASSESS_THEME_STYLE}
      data-theme="assess"
      className="min-h-screen bg-[var(--bg)] text-[var(--text)]"
    >
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6 sm:py-6">
        {/* Top Bar: Exit, Protocol selector, Quick/Guided switcher, Pro Evidence Drawer */}
        <header className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/"
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2 text-sm font-semibold text-[var(--text)] hover:opacity-90"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>{t('assess.exitToHome')}</span>
              </Link>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                  {t('assess.eyebrow')}
                </p>
                <h1 className="font-display-heading text-lg font-extrabold text-[var(--text)] sm:text-xl">
                  {t('assess.title')}
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Protocol selector */}
              <div className="flex w-full min-w-0 flex-col gap-1.5 sm:w-auto sm:flex-row sm:items-center sm:gap-2">
                <label
                  htmlFor="assess-protocol-select"
                  className="shrink-0 text-xs font-semibold text-[var(--text-muted)]"
                >
                  {t('assess.protocolLabel')}
                </label>
                <select
                  id="assess-protocol-select"
                  value={
                    LIVE_CAMERA_SPORT_IDS.has(assessment.sportId) ? assessment.sportId : 'sprint'
                  }
                  onChange={handleProtocolChange}
                  disabled={isBusyTransition}
                  data-testid="assess-protocol-select"
                  className="min-h-10 w-full min-w-0 max-w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-sm font-semibold text-[var(--text)] disabled:opacity-60 sm:w-auto"
                >
                  {sports
                    .filter((sport) => LIVE_CAMERA_SPORT_IDS.has(sport.id))
                    .map((sport) => (
                      <option key={sport.id} value={sport.id}>
                        {t(sport.titleKey)} — {t(contentCatalogAdapter.getProtocolNameKey(sport.protocolId))}
                      </option>
                    ))}
                </select>
              </div>

              {/* Liquid-glass Quick vs Guided switcher */}
              <TabsRoot value={assessment.entryMode} onValueChange={handleModeChange}>
                <TabsList
                  aria-label={t('assess.modeSwitchHint')}
                  className="border-white/20 bg-white/10 backdrop-blur-md shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)]"
                >
                  <TabsTrigger value="quick">{t('assess.modeQuick')}</TabsTrigger>
                  <TabsTrigger value="guided">{t('assess.modeGuided')}</TabsTrigger>
                </TabsList>
              </TabsRoot>

              {/* Pro Evidence Drawer Trigger */}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setDrawerOpen(true)}
                data-testid="open-pro-drawer"
              >
                <FileSearch className="h-4 w-4" aria-hidden="true" />
                <span>{t('assess.openEvidenceDrawer')}</span>
              </Button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-xs text-[var(--text-muted)]">
            <div className="flex flex-wrap items-center gap-1.5">
              {['sprint', 'squat', 'pushup', 'pullup', 'vertical_jump'].map((exId) => {
                const ex = sports.find((s) => s.id === exId);
                if (!ex) return null;
                const active = assessment.sportId === ex.id;
                return (
                  <button
                    key={ex.id}
                    type="button"
                    disabled={isBusyTransition}
                    onClick={() => handleSelectExercise(ex.id)}
                    className={cn(
                      'rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50',
                      active
                        ? 'border-transparent bg-[var(--accent)] text-[var(--on-accent)]'
                        : 'border-white/15 bg-white/5 text-[var(--text-muted)] hover:bg-white/10 hover:text-[var(--text)]'
                    )}
                  >
                    {t(ex.titleKey)}
                  </button>
                );
              })}
            </div>
            <span className="font-mono text-[var(--accent)]">
              {assessment.source === 'live' ? t('assess.sourceLive') : t('assess.sourceSample')}
            </span>
          </div>

          {/* Rule Mode (Practice vs Strict Strength Assessment), Goal Reps & Voice Coach Bar */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-white/15 bg-black/25 p-0.5">
                {(['practice', 'strict'] as const).map((rm) => (
                  <button
                    key={rm}
                    type="button"
                    disabled={isBusyTransition}
                    onClick={() =>
                      setAssessment((prev) => ({
                        ...prev,
                        ruleMode: rm,
                      }))
                    }
                    aria-pressed={assessment.ruleMode === rm}
                    data-testid={`rule-mode-${rm}`}
                    className={cn(
                      'rounded-lg px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50',
                      assessment.ruleMode === rm
                        ? rm === 'strict'
                          ? 'bg-[#F5C451] text-[#101820]'
                          : 'bg-[var(--accent)] text-[var(--on-accent)]'
                        : 'text-[var(--text-muted)] hover:text-white'
                    )}
                  >
                    {t(`assess.ruleModes.${rm}`)}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1" role="group" aria-label={t('assess.goalLabel')}>
                <span className="inline-flex items-center gap-1 pr-1 font-semibold text-[var(--text-muted)]">
                  <Trophy className="h-3.5 w-3.5 text-[#F5C451]" aria-hidden="true" />
                  <span>{t('assess.goalLabel')}:</span>
                </span>
                {[undefined, 5, 10, 15, 20, 25].map((goal) => {
                  const active = assessment.goalReps === goal;
                  return (
                    <button
                      key={goal ?? 'off'}
                      type="button"
                      disabled={isBusyTransition}
                      onClick={() => {
                        goalCelebratedRef.current = false;
                        setAssessment((prev) => ({
                          ...prev,
                          goalReps: goal,
                          goalCompleted: false,
                          goalDurationMs: undefined,
                        }));
                      }}
                      className={cn(
                        'rounded-lg border px-2 py-0.5 font-mono text-[11px] font-bold cursor-pointer disabled:opacity-50',
                        active
                          ? 'border-transparent bg-[#F5C451] text-[#101820]'
                          : 'border-white/15 bg-white/5 text-[var(--text-muted)] hover:text-white'
                      )}
                    >
                      {goal ?? t('assess.goalOff')}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (preferences.audioCuesEnabled) stopVoiceCoach();
                setAudioCuesEnabled(!preferences.audioCuesEnabled);
              }}
              aria-pressed={preferences.audioCuesEnabled}
              data-testid="voice-coach-toggle"
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 font-bold transition-colors cursor-pointer',
                preferences.audioCuesEnabled
                  ? 'border-[#C6F36C]/50 bg-[#C6F36C]/15 text-[#C6F36C]'
                  : 'border-white/15 bg-white/5 text-[var(--text-muted)]'
              )}
            >
              {preferences.audioCuesEnabled ? (
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{t('assess.voiceCoachLabel')}</span>
            </button>
          </div>
        </header>

        {/* Mobile-first preview-first layout: flex-col keeps Primary Preview Card first */}
        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
          {/* PRIMARY PREVIEW & EVIDENCE COLUMN (First in DOM -> top on mobile) */}
          <div className="flex flex-col gap-5 lg:col-span-8">
            <section
              aria-label={t('assess.title')}
              className={cn(
                'rounded-3xl border bg-[var(--surface)] p-4 sm:p-5',
                stateMeta.borderClass
              )}
            >
              {/* Paired Status Header (Icon + Color + Text — never color alone) */}
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold',
                      stateMeta.badgeClass
                    )}
                    data-testid="assess-state-badge"
                  >
                    <StateIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t(`assess.states.${assessment.state}.label`)}</span>
                  </span>

                  {assessment.state === 'active' && (
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1.5 font-mono text-xs font-semibold text-[var(--accent)]">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{(assessment.elapsedMs / 1000).toFixed(1)}s</span>
                      <span>({assessment.progressPercent}%)</span>
                    </span>
                  )}
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void handleToggle3D()}
                  disabled={checking3D}
                  data-testid="toggle-3d-viewer"
                >
                  <Box className="h-4 w-4" aria-hidden="true" />
                  <span>{show3D ? t('viz.backTo2d') : t('viz.viewIn3d')}</span>
                </Button>
              </div>

              <p className="mb-4 text-sm text-[var(--text-muted)]" data-testid="assess-state-hint">
                {t(`assess.states.${assessment.state}.hint`)}
              </p>

              {/* Primary Visual Stage: Live Camera Video (if live stream active) + 2D Landmark / Optional 3D Viewer */}
              <div className="space-y-3">
                {assessment.source === 'live' &&
                  assessment.state !== 'complete' &&
                  assessment.state !== 'insufficient_evidence' && (
                  <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-black">
                    <video
                      ref={videoRef}
                      autoPlay={Boolean(liveStream)}
                      controls={!liveStream}
                      playsInline
                      muted
                      className="h-64 w-full object-contain sm:h-72"
                    />
                    {showFramingGuide && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-4 rounded-xl border-2 border-dashed border-[#C6F36C]/80"
                      />
                    )}
                    <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-black/75 px-2.5 py-1 text-xs font-semibold text-[#C6F36C]">
                        <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t('assess.sourceLive')}</span>
                      </span>
                      <span
                        data-testid="malpractice-guard-status"
                        className={cn(
                          'inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold uppercase',
                          malpracticeGuardStatus === 'active'
                            ? 'bg-emerald-950/85 text-emerald-300'
                            : malpracticeGuardStatus === 'loading'
                              ? 'bg-amber-950/85 text-amber-200'
                              : 'bg-slate-900/85 text-slate-300'
                        )}
                      >
                        <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                        <span>
                          {malpracticeGuardStatus === 'active'
                            ? 'Device Guard ON'
                            : malpracticeGuardStatus === 'loading'
                              ? 'Guard Loading'
                              : malpracticeGuardStatus === 'unavailable'
                                ? 'Guard Offline'
                                : 'Device Guard'}
                        </span>
                      </span>
                    </div>
                    {malpracticeViolation && (
                      <div
                        role="alert"
                        data-testid="malpractice-alert-banner"
                        className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-red-950/92 p-5 text-center text-white backdrop-blur-sm"
                      >
                        <AlertOctagon className="h-10 w-10 text-red-400" aria-hidden="true" />
                        <p className="font-display-heading text-xl font-black uppercase tracking-wide text-red-200">
                          Malpractice Detected — Test Stopped
                        </p>
                        <p className="max-w-md text-sm font-semibold text-white">
                          {getMalpracticeAlertText(malpracticeViolation, preferences.language)}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setMalpracticeViolation(null);
                            malpracticeGuardRef.current?.resetViolation();
                            resetAssessment(assessment.sportId, assessment.protocolId);
                          }}
                          data-testid="malpractice-restart-btn"
                          className="rounded-xl bg-[#C6F36C] px-4 py-2 text-xs font-black text-[#09111F] cursor-pointer"
                        >
                          Remove Device &amp; Restart Test
                        </button>
                      </div>
                    )}
                    {liveTelemetry && (
                      <div className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-2 rounded-lg bg-black/80 px-3 py-1.5 font-mono text-xs font-bold text-white">
                        <span className="text-[#C6F36C]">
                          {t('assess.liveTelemetry.validReps')}: {liveTelemetry.validCount}
                        </span>
                        <span className="text-[var(--text-muted)]">·</span>
                        <span>{liveTelemetry.phase}</span>
                      </div>
                    )}
                    {repPopBanner && !effectiveReducedMotion && (
                      <div
                        key={repPopBanner.seq}
                        data-testid="valid-rep-celebration-toast"
                        style={{ animation: 'thiran-rep-pop 1.65s ease-out forwards' }}
                        className="pointer-events-none absolute bottom-5 left-1/2 z-20 inline-flex items-center gap-2 rounded-full border border-[#F5C451]/80 bg-gradient-to-r from-[#0F2A22]/95 via-[#173A2F]/95 to-[#1E2E52]/95 px-4 py-2 text-sm font-extrabold text-[#F5C451] shadow-[0_10px_28px_rgba(0,0,0,0.5)]"
                      >
                        <Sparkles className="h-4 w-4 text-[#C6F36C]" aria-hidden="true" />
                        <span>{t('celebration.validRepToast', { count: repPopBanner.count })}</span>
                      </div>
                    )}
                  </div>
                )}

                {show3D && !viewer3DUnavailable ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span>{t('assess.viewer3d.heading')}</span>
                      <span className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-0.5 font-mono text-[var(--accent)]">
                        {t('viz.estimated3dLabel')}
                      </span>
                    </div>
                    <Viewer3DErrorBoundary
                      onError={() => {
                        setViewer3DUnavailable(true);
                        setShow3D(false);
                      }}
                    >
                      <Suspense
                        fallback={
                          <div className="flex h-72 items-center justify-center rounded-2xl border border-[var(--border)] bg-[#070D19] text-sm text-[var(--text-muted)]">
                            {t('assess.viewer3d.loading')}
                          </div>
                        }
                      >
                        <LazyDigitalTwin3D
                          payload={vizPayload}
                          frame={activeFrame}
                          highlightedJoints={highlightedJoints}
                          reducedMotion={effectiveReducedMotion}
                          onFallbackTo2D={() => {
                            setViewer3DUnavailable(true);
                            setShow3D(false);
                          }}
                        />
                      </Suspense>
                    </Viewer3DErrorBoundary>
                  </div>
                ) : (
                  (!liveStream || assessment.source === 'sample' || assessment.state === 'complete' || assessment.state === 'insufficient_evidence') && (
                    <MovementExplorer2D
                      payload={vizPayload}
                      playback={playback}
                      overrideFrame={assessment.state === 'active' ? assessment.currentFrame : undefined}
                      highlightedJoints={highlightedJoints}
                      showFramingGuide={showFramingGuide}
                      allowMirrorToggle={true}
                    />
                  )
                )}

                {viewer3DUnavailable && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 rounded-xl border border-[var(--status-warning)]/50 bg-[var(--status-warning)]/10 px-3.5 py-2.5 text-xs text-[var(--status-warning)]"
                    data-testid="viewer3d-unavailable-banner"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t('assess.viewer3d.unavailable')}</span>
                  </div>
                )}

                {assessment.source === 'live' && liveTelemetry && (
                  <div
                    data-testid="monofusion-live-telemetry"
                    className={cn(
                      'grid grid-cols-3 gap-2 rounded-2xl border border-[#C6F36C]/35 bg-[#0E1B33] p-3 text-xs',
                      (assessment.state === 'complete' || assessment.state === 'insufficient_evidence') &&
                        'sm:grid-cols-4'
                    )}
                  >
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        {t('assess.liveTelemetry.validReps')}
                      </span>
                      <span className="font-mono text-base font-extrabold text-[#C6F36C]">
                        {liveTelemetry.validCount}
                      </span>
                    </div>
                    {(assessment.state === 'complete' ||
                      assessment.state === 'insufficient_evidence') && (
                      <div>
                        <span className="block text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                          {t('assess.liveTelemetry.invalidAttempts')}
                        </span>
                        <span className="font-mono text-base font-extrabold text-[#FBBF24]">
                          {liveTelemetry.invalidCount}
                        </span>
                      </div>
                    )}
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        {t('assess.liveTelemetry.phase')}
                      </span>
                      <span className="font-mono text-xs font-bold text-white">
                        {liveTelemetry.phase}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        {t('assess.liveTelemetry.lighting')}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#A8E6BC]">
                        {liveTelemetry.lightingStatus}
                      </span>
                    </div>
                  </div>
                )}

                {/* Shared Motion Timeline — always accessible under preview, preserving state across 2D & 3D */}
                <MotionTimeline payload={vizPayload} playback={playback} />
              </div>

              {/* Readiness Reason Codes when checking setup, interrupted, or insufficient evidence */}
              {(assessment.state === 'checking_setup' ||
                assessment.state === 'interrupted' ||
                assessment.state === 'insufficient_evidence' ||
                assessment.state === 'error') &&
                assessment.reasonCodes.length > 0 && (
                  <ul
                    className="mt-4 space-y-2"
                    aria-label={t('assess.drawer.reasonCodes')}
                    data-testid="reason-codes-list"
                  >
                    {assessment.reasonCodes.map((code) => (
                      <li
                        key={code}
                        className="flex items-start gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2 text-xs text-[var(--text)]"
                      >
                        <AlertTriangle
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                          aria-hidden="true"
                        />
                        <div>
                          <span className="mr-2 font-mono font-bold text-[var(--accent)]">
                            {code}
                          </span>
                          <span>{translateReasonCode(t, code)}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

              {/* AutoPilot countdown indicator */}
              {countdownSec !== null && (
                <div
                  role="status"
                  className="mt-4 flex items-center justify-between rounded-xl border border-[var(--accent)] bg-[var(--accent)]/15 px-4 py-2.5 text-sm font-bold text-[var(--accent)]"
                >
                  <span className="flex items-center gap-2">
                    <Timer className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {t('assess.autoPilotLabel')}: {countdownSec}s
                    </span>
                  </span>
                  <Button variant="ghost" size="sm" onClick={stopCountdown}>
                    {t('assess.actions.pause')}
                  </Button>
                </div>
              )}

              {/* State-Specific Recoverable Primary Actions */}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                {assessment.state === 'idle' && (
                  <>
                    <Button
                      variant="primary"
                      onClick={() =>
                        void startSampleReadiness(assessment.sportId, assessment.protocolId)
                      }
                      data-testid="action-try-sample"
                    >
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      <span>{t('assess.actions.trySample')}</span>
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => void handleOpenCameraSetup()}
                      data-testid="action-open-camera"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                      <span>{t('assess.actions.startCamera')}</span>
                    </Button>
                    <input
                      ref={videoFileInputRef}
                      type="file"
                      accept="video/*"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) {
                          void handleAnalyzeVideoFile(file);
                        }
                      }}
                    />
                    <Button
                      variant="outline"
                      onClick={() => videoFileInputRef.current?.click()}
                      data-testid="action-upload-video"
                    >
                      <Upload className="h-4 w-4" aria-hidden="true" />
                      <span>{t('assess.actions.uploadVideo')}</span>
                    </Button>
                  </>
                )}

                {assessment.state === 'requesting_permission' && (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      void startSampleReadiness(assessment.sportId, assessment.protocolId)
                    }
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>{t('assess.actions.trySample')}</span>
                  </Button>
                )}

                {(assessment.state === 'permission_denied' ||
                  assessment.state === 'camera_unavailable' ||
                  assessment.state === 'error' ||
                  assessment.state === 'insufficient_evidence') && (
                  <>
                    <Button
                      variant="primary"
                      onClick={handleRetrySetup}
                      data-testid="action-retry-setup"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>{t('assess.actions.retry')}</span>
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() =>
                        void startSampleReadiness(assessment.sportId, assessment.protocolId)
                      }
                      data-testid="action-fallback-sample"
                    >
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      <span>{t('assess.actions.trySample')}</span>
                    </Button>
                  </>
                )}

                {assessment.state === 'ready' && (
                  <>
                    <Button
                      variant="primary"
                      onClick={() => void beginCaptureNow()}
                      data-testid="action-begin-capture"
                    >
                      <Play className="h-4 w-4" aria-hidden="true" />
                      <span>{t('assess.actions.startCapture')}</span>
                    </Button>
                    <Button variant="outline" onClick={handleReset}>
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>{t('assess.actions.reset')}</span>
                    </Button>
                  </>
                )}

                {assessment.state === 'active' && (
                  <>
                    <Button
                      variant="secondary"
                      onClick={handlePauseSession}
                      data-testid="action-pause"
                    >
                      <Pause className="h-4 w-4" aria-hidden="true" />
                      <span>{t('assess.actions.pause')}</span>
                    </Button>
                    <Button
                      variant="primary"
                      onClick={handleStopSession}
                      data-testid="action-stop"
                    >
                      <Square className="h-4 w-4" aria-hidden="true" />
                      <span>{t('assess.actions.stop')}</span>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleSimulateInterruption}
                      data-testid="action-simulate-interruption"
                    >
                      {t('assess.actions.simulateInterruption')}
                    </Button>
                    {assessment.source === 'sample' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleSimulateInsufficient}
                        data-testid="action-simulate-insufficient"
                      >
                        {t('assess.actions.simulateInsufficient')}
                      </Button>
                    )}
                  </>
                )}

                {assessment.state === 'interrupted' && (
                  <>
                    <Button
                      variant="primary"
                      onClick={() => void handleRecheckSetup()}
                      data-testid="action-recheck-setup"
                    >
                      <ScanEye className="h-4 w-4" aria-hidden="true" />
                      <span>{t('assess.actions.recheckSetup')}</span>
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={handleReset}
                      data-testid="action-reset-interrupted"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>{t('assess.actions.reset')}</span>
                    </Button>
                  </>
                )}

                {assessment.state === 'ready_to_resume' && (
                  <>
                    <Button
                      variant="primary"
                      onClick={() => void handleConfirmResume()}
                      data-testid="action-confirm-resume"
                    >
                      <PlayCircle className="h-4 w-4" aria-hidden="true" />
                      <span>{t('assess.actions.confirmResume')}</span>
                    </Button>
                    <Button variant="outline" onClick={handleReset}>
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>{t('assess.actions.reset')}</span>
                    </Button>
                  </>
                )}

                {assessment.state === 'complete' && (
                  <>
                    <Button
                      variant="primary"
                      onClick={() => setDrawerOpen(true)}
                      data-testid="action-inspect-pro-drawer"
                    >
                      <FileSearch className="h-4 w-4" aria-hidden="true" />
                      <span>{t('assess.openEvidenceDrawer')}</span>
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={handleReset}
                      data-testid="action-new-assessment"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>{t('assess.actions.reset')}</span>
                    </Button>
                  </>
                )}
              </div>

              {assessment.state === 'insufficient_evidence' && assessment.receipt && (
                <div className="mt-4 space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4 text-xs text-[var(--text-muted)]">
                  <div data-testid="monofusion-final-message">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                      {t('assess.engineSummaryHeading')}
                    </p>
                    <p className="mt-1 font-semibold text-[var(--text)]">
                      {assessment.receipt.diagnostics?.engine === 'MonoFusion'
                        ? assessment.receipt.fallbackSummary
                        : t(assessment.receipt.summaryKey, {
                            defaultValue: assessment.receipt.fallbackSummary,
                          })}
                    </p>
                  </div>

                  {assessment.receipt.diagnostics?.engine === 'MonoFusion' && (
                    <div data-testid="monofusion-mistakes-list" className="space-y-2 border-t border-[var(--border)] pt-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#FBBF24]">
                        {t('assess.mistakesHeading')}
                      </p>
                      {assessment.receipt.observations.filter((o) => o.severity === 'caution').length === 0 ? (
                        <p className="text-[var(--status-positive)]">{t('assess.noMistakes')}</p>
                      ) : (
                        <ul className="space-y-2">
                          {assessment.receipt.observations
                            .filter((o) => o.severity === 'caution')
                            .map((mistake, idx) => (
                              <li key={mistake.id}>
                                <button
                                  type="button"
                                  onClick={() => handleSelectObservation(mistake)}
                                  className="w-full rounded-xl border border-[#FBBF24]/45 bg-[#271F17] p-3 text-left transition-colors hover:border-[#FBBF24] cursor-pointer"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-[#FBBF24]">
                                      {t('assess.mistakeNumber', { count: idx + 1 })}
                                    </span>
                                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                                      {(mistake.timestampMs / 1000).toFixed(1)}s
                                    </span>
                                  </div>
                                  <p className="mt-1 text-[var(--text)]">
                                    {t(mistake.summaryKey, { defaultValue: mistake.fallbackSummary })}
                                  </p>
                                </button>
                              </li>
                            ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Thiran Explain — Plain-Language Evidence, MonoFusion Final Message & End-Only Mistakes (when complete) */}
            {assessment.state === 'complete' && assessment.receipt && (
              <section
                aria-labelledby="thiran-explain-heading"
                className="space-y-5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5"
              >
                <div>
                  <h2
                    id="thiran-explain-heading"
                    className="font-display-heading text-lg font-extrabold text-[var(--text)]"
                  >
                    {t('assess.explainHeading')}
                  </h2>
                  <div
                    data-testid="monofusion-final-message"
                    className="mt-2 rounded-2xl border border-[#38BDF8]/35 bg-[#10223E] p-4 text-sm leading-relaxed text-[#F4F7FC]"
                  >
                    {assessment.receipt.diagnostics?.engine === 'MonoFusion' ? (
                      <>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#38BDF8]">
                          {t('assess.engineSummaryHeading')}
                        </p>
                        <p className="mt-1 font-semibold text-[#C6F36C]">
                          {assessment.receipt.fallbackSummary}
                        </p>
                      </>
                    ) : (
                      <p>
                        {t(assessment.receipt.summaryKey, {
                          defaultValue: assessment.receipt.fallbackSummary,
                        })}
                      </p>
                    )}
                  </div>
                </div>

                {/* Per-Mistake Breakdown — Shown Strictly At The End */}
                {assessment.receipt.diagnostics?.engine === 'MonoFusion' && (
                  <div data-testid="monofusion-mistakes-list" className="space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#FBBF24]">
                      {t('assess.mistakesHeading')}
                    </h3>
                    {assessment.receipt.observations.filter((o) => o.severity === 'caution').length === 0 ? (
                      <p className="rounded-2xl border border-[#C6F36C]/40 bg-[#10262A] p-3.5 text-xs font-semibold text-[#C6F36C]">
                        {t('assess.noMistakes')}
                      </p>
                    ) : (
                      <ul className="space-y-2.5">
                        {assessment.receipt.observations
                          .filter((o) => o.severity === 'caution')
                          .map((mistake, idx) => (
                            <li key={mistake.id}>
                              <button
                                type="button"
                                onClick={() => handleSelectObservation(mistake)}
                                className="w-full rounded-2xl border border-[#FBBF24]/50 bg-[#271F17] p-3.5 text-left transition-colors hover:border-[#FBBF24] cursor-pointer"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-[#FBBF24]">
                                    {t('assess.mistakeNumber', { count: idx + 1 })}
                                  </span>
                                  <span className="font-mono text-xs text-[var(--text-muted)]">
                                    {(mistake.timestampMs / 1000).toFixed(1)}s
                                  </span>
                                </div>
                                <p className="mt-1 text-xs leading-relaxed text-[#F4F7FC]">
                                  {t(mistake.summaryKey, { defaultValue: mistake.fallbackSummary })}
                                </p>
                              </button>
                            </li>
                          ))}
                      </ul>
                    )}
                  </div>
                )}

                {/* Selected Timeline Evidence Details */}
                {playback.selectedEvidence && (
                  <div
                    data-testid="selected-evidence-detail"
                    className="rounded-2xl border border-[var(--accent)]/40 bg-[var(--surface-elevated)] p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[var(--accent)]">
                        {t(playback.selectedEvidence.phaseKey, {
                          defaultValue: playback.selectedEvidence.fallbackLabel,
                        })}
                      </span>
                      <span className="font-mono text-[var(--text-muted)]">
                        {(playback.selectedEvidence.timestampMs / 1000).toFixed(1)}s
                      </span>
                    </div>
                    <p className="mt-1 text-[var(--text)]">
                      {t(playback.selectedEvidence.summaryKey, {
                        defaultValue: playback.selectedEvidence.fallbackSummary,
                      })}
                    </p>
                  </div>
                )}

                {/* Observations List */}
                {assessment.receipt.observations.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      {t('assess.observationsHeading')}
                    </h3>
                    <ul className="space-y-2.5">
                      {assessment.receipt.observations.map((obs) => {
                        const isSelected = selectedObservationId === obs.id;
                        return (
                          <li key={obs.id}>
                            <button
                              type="button"
                              onClick={() => handleSelectObservation(obs)}
                              className={cn(
                                'w-full rounded-2xl border p-3.5 text-left transition-colors cursor-pointer',
                                obs.severity === 'positive'
                                  ? 'border-[#C6F36C]/45 bg-[#10262A]'
                                  : obs.severity === 'caution'
                                    ? 'border-[#FBBF24]/45 bg-[#271F17]'
                                    : 'border-[#38BDF8]/40 bg-[#12223C]',
                                isSelected && 'ring-2 ring-[var(--accent)]'
                              )}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-2 text-sm font-bold text-[var(--text)]">
                                  {obs.severity === 'positive' ? (
                                    <CheckCircle2
                                      className="h-4 w-4 shrink-0 text-[var(--status-positive)]"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <AlertTriangle
                                      className="h-4 w-4 shrink-0 text-[var(--status-warning)]"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span>
                                    {t(obs.labelKey, { defaultValue: obs.fallbackLabel })}
                                  </span>
                                </span>
                                <span className="font-mono text-xs font-semibold text-[var(--accent)]">
                                  {Math.round(obs.confidence * 100)}% ·{' '}
                                  {(obs.timestampMs / 1000).toFixed(1)}s
                                </span>
                              </div>
                              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                                {t(obs.summaryKey, { defaultValue: obs.fallbackSummary })}
                              </p>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </section>
            )}
          </div>

          {/* SECONDARY CONTROLS, GUIDED CHECKLIST & ADAPTER SETTINGS COLUMN */}
          <aside className="flex flex-col gap-5 lg:col-span-4">
            {/* Guided 3-step checklist (shown when Guided entry mode is active) */}
            {assessment.entryMode === 'guided' && (
              <section
                aria-label={t('assess.modeGuided')}
                className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5"
                data-testid="guided-checklist"
              >
                <h2 className="font-display-heading text-base font-bold text-[var(--text)]">
                  {t('assess.modeGuided')}
                </h2>
                <ol className="mt-3 space-y-3">
                  {[
                    {
                      title: t('assess.guided.step1Title'),
                      body: t('assess.guided.step1Body'),
                      done: guidedStep1Done,
                    },
                    {
                      title: t('assess.guided.step2Title'),
                      body: t('assess.guided.step2Body'),
                      done: guidedStep2Done,
                    },
                    {
                      title: t('assess.guided.step3Title'),
                      body: t('assess.guided.step3Body'),
                      done: guidedStep3Done,
                    },
                  ].map((step) => (
                    <li
                      key={step.title}
                      className={cn(
                        'rounded-2xl border p-3',
                        step.done
                          ? 'border-[var(--status-positive)]/60 bg-[var(--surface-elevated)]'
                          : 'border-[var(--border)] bg-[var(--surface-elevated)]/60'
                      )}
                    >
                      <div className="flex items-center gap-2 text-sm font-bold text-[var(--text)]">
                        {step.done ? (
                          <CheckCircle2
                            className="h-4 w-4 shrink-0 text-[var(--status-positive)]"
                            aria-hidden="true"
                          />
                        ) : (
                          <CircleDot
                            className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
                            aria-hidden="true"
                          />
                        )}
                        <span>{step.title}</span>
                      </div>
                      <p className="mt-1 pl-6 text-xs text-[var(--text-muted)]">{step.body}</p>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* Capture Preferences: Low-Power Mode & AutoPilot */}
            <section className="space-y-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
                  <BatteryCharging className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                  <span>{t('assess.lowPowerToggle')}</span>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.lowPowerMode}
                  onClick={() => setLowPowerMode(!preferences.lowPowerMode)}
                  data-testid="low-power-toggle"
                  className={cn(
                    'inline-flex min-h-9 min-w-16 items-center justify-center rounded-xl border px-3 text-xs font-bold cursor-pointer',
                    preferences.lowPowerMode
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]'
                      : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)]'
                  )}
                >
                  {preferences.lowPowerMode ? 'ON' : 'OFF'}
                </button>
              </div>

              {capabilities.supportsAutoPilot ? (
                <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] pt-3">
                  <span className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
                    <Timer className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                    <span>{t('assess.autoPilotLabel')}</span>
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoPilotEnabled}
                    onClick={() => setAutoPilotEnabled((prev) => !prev)}
                    data-testid="autopilot-toggle"
                    className={cn(
                      'inline-flex min-h-9 min-w-16 items-center justify-center rounded-xl border px-3 text-xs font-bold cursor-pointer',
                      autoPilotEnabled
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]'
                        : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)]'
                    )}
                  >
                    {autoPilotEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              ) : (
                <p
                  className="border-t border-[var(--border)] pt-3 text-xs text-[var(--text-muted)]"
                  data-testid="autopilot-unavailable"
                >
                  {t('assess.autoPilotUnavailable')}
                </p>
              )}

              <p className="border-t border-[var(--border)] pt-3 text-xs text-[var(--text-muted)]">
                {t(capabilities.statusNoteKey)}
              </p>
            </section>

            {/* Empty-state hint when evidence has not been generated yet */}
            {assessment.state !== 'complete' && (
              <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
                <h2 className="font-display-heading text-sm font-bold text-[var(--text)]">
                  {t('assess.explainHeading')}
                </h2>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
                  {t('assess.noEvidenceYet')}
                </p>
              </section>
            )}
          </aside>
        </div>

        {/* Coach Video Review Tools: slow-mo, ±1 frame stepping, annotated skeleton + mistake export */}
        <VideoReviewToolbar
          frames={vizPayload.frames}
          frameIndex={Math.max(
            0,
            Math.min(
              vizPayload.frames.length - 1,
              vizPayload.frames.findIndex((f) => f.timestampMs >= playback.currentTimeMs)
            )
          )}
          playbackRate={playback.playbackRate}
          observations={assessment.receipt?.observations ?? []}
          onChangeRate={(rate) => playback.setPlaybackRate(rate as 0.25 | 0.5 | 1 | 1.5)}
          onStepFrame={(delta) => {
            if (vizPayload.frames.length === 0) return;
            const cur = Math.max(
              0,
              vizPayload.frames.findIndex((f) => f.timestampMs >= playback.currentTimeMs)
            );
            const nextIdx = Math.max(0, Math.min(vizPayload.frames.length - 1, cur + delta));
            playback.pause();
            playback.seek(vizPayload.frames[nextIdx].timestampMs);
          }}
        />

        {/* Interactive Official Fitness Battery Practice (Plate Tapping, Sit & Reach, Curl-Up, 50m/600m, BMI, Flamingo, Para) */}
        <BatteryQuickPractice />

        {/* Anti-Cheating Integrity & Calibration Panel (real camera/video + sample inputs) */}
        <IntegrityCalibrationPanel
          frames={vizPayload.frames}
          subjectCount={assessment.source === 'live' ? liveTelemetry?.subjectCount : undefined}
          sportId={assessment.sportId}
          source={assessment.source}
        />
      </div>

      <ProEvidenceDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        receipt={assessment.receipt}
        activeReasonCodes={assessment.reasonCodes}
      />

      <CelebrationCard
        open={celebrationOpen}
        mode={celebrationMode}
        exerciseName={t(sports.find((s) => s.id === assessment.sportId)?.titleKey ?? assessment.sportId)}
        goalReps={assessment.goalReps ?? 0}
        validReps={
          liveTelemetry?.validCount ??
          (typeof assessment.receipt?.diagnostics?.validReps === 'number'
            ? assessment.receipt.diagnostics.validReps
            : (assessment.goalReps ?? 0))
        }
        durationMs={assessment.goalDurationMs ?? assessment.elapsedMs}
        ruleMode={assessment.ruleMode}
        reducedMotion={effectiveReducedMotion}
        onClose={() => setCelebrationOpen(false)}
        onContinue={() => setCelebrationOpen(false)}
        onFinishAndViewProgress={() => {
          setCelebrationOpen(false);
          handleStopSession();
          navigate('/progress');
        }}
      />
    </div>
  );
}

export default AssessPage;
