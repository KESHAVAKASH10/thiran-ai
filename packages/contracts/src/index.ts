export type LanguageCode = 'en' | 'ta' | 'hi' | 'te' | 'kn' | 'ml' | 'bn';

export type RouteThemeId = 'home' | 'discover' | 'assess' | 'learn' | 'progress' | 'leaderboard' | 'login' | 'admin';

export type UserRole =
  | 'guest'
  | 'athlete'
  | 'parent'
  | 'coach'
  | 'school_admin'
  | 'district_officer'
  | 'admin';

export type AssessmentRuleMode = 'practice' | 'strict';

export type PracticeLevel = 'beginner' | 'advanced';

export interface AthleteProfile {
  id: string;
  role: UserRole;
  name: string;
  district: string;
  preferredSports: string[];
  createdAt: string;
  isSample?: boolean;
}

export interface StrictResultRecord {
  id: string;
  athleteId: string;
  athleteName: string;
  district: string;
  sportId: string;
  protocolId: string;
  ruleMode: AssessmentRuleMode;
  validReps: number;
  invalidReps: number;
  unassessableCount: number;
  durationMs: number;
  goalReps?: number;
  goalCompleted?: boolean;
  practiceLevel?: PracticeLevel;
  mistakesCount: number;
  createdAt: string;
  isSample?: boolean;
}

export type AssessmentEntryMode = 'quick' | 'guided';

export type AssessmentState =
  | 'idle'
  | 'requesting_permission'
  | 'permission_denied'
  | 'camera_unavailable'
  | 'checking_setup'
  | 'ready'
  | 'active'
  | 'interrupted'
  | 'ready_to_resume'
  | 'complete'
  | 'insufficient_evidence'
  | 'error';

export type ReadinessReasonCode =
  | 'READY_OK'
  | 'MOVE_INTO_FRAME'
  | 'STEP_BACK_FULL_BODY'
  | 'IMPROVE_LIGHTING'
  | 'STABILIZE_CAMERA'
  | 'HOLD_START_POSE'
  | 'PARTIAL_OCCLUSION'
  | 'ENGINE_UNAVAILABLE'
  | 'LOW_POWER_SUGGESTED'
  | (string & {});

export type LandmarkCoordinateSpace = 'normalized_image' | 'pixel_image' | 'world_meters';

export type LandmarkProvenance =
  | 'model_estimate'
  | 'filtered_estimate'
  | 'visual_interpolation';

export interface LandmarkPoint {
  id?: string;
  name: string;
  x: number; // normalized 0..1 in image space, or meters in world_meters
  y: number; // normalized 0..1 in image space, or meters in world_meters
  z?: number;
  visibility?: number;
  presence?: number;
  coordinateSpace?: LandmarkCoordinateSpace;
  provenance?: LandmarkProvenance;
}

export interface LandmarkFrame {
  timestampMs: number;
  labelKey?: string;
  sourceWidth?: number;
  sourceHeight?: number;
  landmarks: LandmarkPoint[];
  worldLandmarks?: LandmarkPoint[];
}

export interface TimelineMarker {
  id: string;
  timestampMs: number;
  phaseKey: string;
  fallbackLabel: string;
  status: 'good' | 'attention' | 'neutral';
}

export interface ObservationItem {
  id: string;
  timestampMs: number;
  labelKey: string;
  fallbackLabel: string;
  summaryKey: string;
  fallbackSummary: string;
  confidence: number;
  severity: 'positive' | 'caution' | 'info';
  jointFocus?: string[];
  metrics?: Record<string, string | number>;
}

export interface EvidenceReceipt {
  sessionId: string;
  protocolId: string;
  sportId: string;
  source: 'sample' | 'live';
  startedAt: string;
  completedAt?: string;
  durationMs: number;
  framesAnalyzed: number;
  readinessScore: number;
  qualityTier: 'sufficient' | 'insufficient';
  summaryKey: string;
  fallbackSummary: string;
  observations: ObservationItem[];
  timeline: TimelineMarker[];
  reasonCodes: ReadinessReasonCode[];
  landmarksSequence: LandmarkFrame[];
  diagnostics?: Record<string, string | number | boolean>;
}

export interface VisionEngineCapabilities {
  mode: 'sample' | 'live';
  available: boolean;
  supportsAutoPilot: boolean;
  supportsLowPowerMode: boolean;
  connectionStatus: 'connected' | 'sample_only' | 'pending_backend';
  statusNoteKey: string;
}

export interface VisionEngineEvent {
  state: AssessmentState;
  reasonCodes: ReadinessReasonCode[];
  currentFrame?: LandmarkFrame;
  elapsedMs: number;
  progressPercent: number;
  receipt?: EvidenceReceipt;
  errorKey?: string;
  fallbackError?: string;
}

export interface StartSessionOptions {
  sportId: string;
  protocolId: string;
  lowPowerMode?: boolean;
  autoPilot?: boolean;
  ruleMode?: AssessmentRuleMode;
  goalReps?: number;
  practiceLevel?: PracticeLevel;
  initialCounts?: {
    validCount: number;
    invalidCount: number;
    unassessableCount: number;
  };
  videoElement?: HTMLVideoElement | null;
  stream?: MediaStream | null;
}

export interface VisionEngineAdapter {
  readonly id: string;
  getCapabilities(): VisionEngineCapabilities;
  checkReadiness(videoElement?: HTMLVideoElement | null): Promise<{
    ready: boolean;
    reasonCodes: ReadinessReasonCode[];
  }>;
  startSession(options: StartSessionOptions): Promise<void>;
  pauseSession(reasonCode?: ReadinessReasonCode): void;
  markReadyToResume(): Promise<boolean>;
  resumeSession(): Promise<void>;
  stopSession(): void;
  simulateInsufficientEvidence?: () => void;
  subscribe(listener: (event: VisionEngineEvent) => void): () => void;
  dispose(): void;
}

// Member 3: Read-only Visualization Contract & Optional 3D Viewer
export interface RecordingViewInfo {
  sourceWidth: number;
  sourceHeight: number;
  rotationDeg: 0 | 90 | 180 | 270;
  mirrored: boolean;
  objectFit: 'contain' | 'cover';
}

export interface CalibrationInfo {
  unit: 'meters' | 'degrees' | 'normalized';
  calibrated: boolean;
  referenceHeightMeters?: number;
}

export type VisualizationEvidenceStatus =
  | 'good'
  | 'attention'
  | 'insufficient'
  | 'unavailable';

export interface VisualizationEvidenceMarker {
  id: string;
  startMs: number;
  endMs: number;
  timestampMs: number;
  status: VisualizationEvidenceStatus;
  reasonCode: ReadinessReasonCode;
  phaseKey: string;
  fallbackLabel: string;
  summaryKey: string;
  fallbackSummary: string;
  jointFocus?: string[];
}

export interface VisualizationSessionPayload {
  sessionId: string;
  source: 'sample' | 'live';
  sportId: string;
  protocolId: string;
  durationMs: number;
  viewInfo: RecordingViewInfo;
  calibration: CalibrationInfo;
  frames: LandmarkFrame[];
  hasWorldLandmarks: boolean;
  evidenceMarkers: VisualizationEvidenceMarker[];
  mediaUrl?: string;
  mediaPermitted: boolean;
}

export interface Viewer3DStatus {
  available: boolean;
  connectionStatus: 'connected' | 'experimental_local' | 'unavailable';
  fallbackReasonKey?: string;
}

// Member 4: Storage, Preferences, Consent & Continuity Contract
export interface UserPreferences {
  language: LanguageCode;
  reducedMotion: boolean;
  lowPowerMode: boolean;
  audioCuesEnabled: boolean;
}

export interface ConsentRecord {
  cameraPermissionPrompted: boolean;
  localSessionSaveConsent: boolean;
  updatedAt: string;
}

export interface SavedSessionRecord {
  id: string;
  source: 'sample' | 'personal';
  sportId: string;
  protocolId: string;
  createdAt: string;
  updatedAt: string;
  state: AssessmentState;
  entryMode: AssessmentEntryMode;
  ruleMode?: AssessmentRuleMode;
  goalReps?: number;
  goalCompleted?: boolean;
  goalDurationMs?: number;
  practiceLevel?: PracticeLevel;
  athleteId?: string;
  athleteName?: string;
  district?: string;
  receipt?: EvidenceReceipt;
  recoverable: boolean;
}

export interface SkillPassportBadge {
  id: string;
  titleKey: string;
  fallbackTitle: string;
  earnedAt: string;
  sportId: string;
}

export interface SkillPassport {
  guestMode: boolean;
  accountStatus: 'guest_local' | 'connected';
  displayName: string;
  sportsExplored: string[];
  completedPersonalCount: number;
  completedSampleCount: number;
  badges: SkillPassportBadge[];
}

export interface SessionStorageAdapter {
  getPreferences(): UserPreferences;
  savePreferences(prefs: UserPreferences): void;
  getConsent(): ConsentRecord;
  saveConsent(consent: ConsentRecord): void;
  listSessions(): SavedSessionRecord[];
  saveSession(record: SavedSessionRecord): void;
  getRecoverableSession(): SavedSessionRecord | null;
  clearRecoverableSession(sessionId?: string): void;
  getSkillPassport(): SkillPassport;
  getBackendStatus(): {
    syncConnected: boolean;
    statusKey: string;
  };
}

// Member 5: Sports Catalog, Lessons, Protocols & Translations Contract
export type InterestTag = 'speed' | 'agility' | 'precision' | 'team' | 'endurance';
export type SpaceTag = 'compact' | 'court' | 'ground';
export type EquipmentTag = 'none' | 'minimal' | 'standard';

export interface SportCatalogEntry {
  id: string;
  slug: string;
  titleKey: string;
  subtitleKey: string;
  interests: InterestTag[];
  spaceRequired: SpaceTag;
  equipment: EquipmentTag;
  image: string;
  imageAltKey: string;
  protocolId: string;
  lessonId: string;
  isExampleEntry: boolean;
}

export interface LessonCue {
  id: string;
  timestampMs: number;
  cueKey: string;
  fallbackCue: string;
}

export interface LessonEntry {
  id: string;
  sportId: string;
  titleKey: string;
  summaryKey: string;
  durationLabel: string;
  coachReviewed: boolean;
  protocolId: string;
  transcriptKey: string;
  relatedSkillIds: string[];
  cues: LessonCue[];
  demoKeyframes: LandmarkFrame[];
  audioAssetStatus: 'synthesized_tts_fallback' | 'pending_studio_audio' | 'connected';
}

export interface ContentCatalogAdapter {
  getSports(): SportCatalogEntry[];
  getLessons(): LessonEntry[];
  getLessonById(id: string): LessonEntry | undefined;
  getProtocolNameKey(protocolId: string): string;
  getCatalogStatus(): {
    source: 'team_curated_example' | 'connected_cms';
    coachContentConnected: boolean;
  };
}
