import type {
  EvidenceReceipt,
  LandmarkFrame,
  LandmarkPoint,
  SportCatalogEntry,
  LessonEntry,
} from '@thiran/contracts';

export const SKELETON_EDGES: ReadonlyArray<[string, string]> = [
  ['nose', 'left_shoulder'],
  ['nose', 'right_shoulder'],
  ['left_shoulder', 'right_shoulder'],
  ['left_shoulder', 'left_elbow'],
  ['left_elbow', 'left_wrist'],
  ['right_shoulder', 'right_elbow'],
  ['right_elbow', 'right_wrist'],
  ['left_shoulder', 'left_hip'],
  ['right_shoulder', 'right_hip'],
  ['left_hip', 'right_hip'],
  ['left_hip', 'left_knee'],
  ['left_knee', 'left_ankle'],
  ['right_hip', 'right_knee'],
  ['right_knee', 'right_ankle'],
];

function createSprintFrame(t: number, timestampMs: number, labelKey?: string): LandmarkFrame {
  const lean = 0.14 * (1 - t * 0.55);
  const stride = Math.sin(t * Math.PI * 2);
  const lift = Math.max(0, stride) * 0.11;
  const oppLift = Math.max(0, -stride) * 0.11;

  const hipX = 0.38 + t * 0.24;
  const hipY = 0.56 - t * 0.04;
  const shoulderX = hipX + lean;
  const shoulderY = hipY - 0.18 - t * 0.03;

  const landmarks: LandmarkPoint[] = [
    { name: 'nose', x: shoulderX + 0.04, y: shoulderY - 0.08, z: 0, visibility: 0.98 },
    { name: 'left_shoulder', x: shoulderX - 0.02, y: shoulderY, z: -0.05, visibility: 0.97 },
    { name: 'right_shoulder', x: shoulderX + 0.03, y: shoulderY + 0.01, z: 0.05, visibility: 0.97 },
    { name: 'left_elbow', x: shoulderX - 0.06 + stride * 0.07, y: shoulderY + 0.09, z: -0.06, visibility: 0.95 },
    { name: 'left_wrist', x: shoulderX - 0.01 + stride * 0.11, y: shoulderY + 0.13 - lift * 0.3, z: -0.06, visibility: 0.94 },
    { name: 'right_elbow', x: shoulderX + 0.06 - stride * 0.07, y: shoulderY + 0.09, z: 0.06, visibility: 0.95 },
    { name: 'right_wrist', x: shoulderX + 0.11 - stride * 0.09, y: shoulderY + 0.12 - oppLift * 0.3, z: 0.06, visibility: 0.94 },
    { name: 'left_hip', x: hipX - 0.02, y: hipY, z: -0.04, visibility: 0.98 },
    { name: 'right_hip', x: hipX + 0.02, y: hipY + 0.01, z: 0.04, visibility: 0.98 },
    { name: 'left_knee', x: hipX + 0.04 + stride * 0.09, y: hipY + 0.14 - lift, z: -0.04, visibility: 0.97 },
    { name: 'left_ankle', x: hipX - 0.02 + stride * 0.11, y: hipY + 0.31 - lift * 0.85, z: -0.04, visibility: 0.95 },
    { name: 'right_knee', x: hipX + 0.03 - stride * 0.08, y: hipY + 0.15 - oppLift, z: 0.04, visibility: 0.97 },
    { name: 'right_ankle', x: hipX - 0.03 - stride * 0.1, y: hipY + 0.32 - oppLift * 0.85, z: 0.04, visibility: 0.95 },
  ];

  return { timestampMs, labelKey, landmarks };
}

function createSquatFrame(t: number, timestampMs: number, labelKey?: string): LandmarkFrame {
  // Smooth rep cycle: standing (0) -> parallel bottom (0.5) -> standing (1)
  const depth = Math.sin(t * Math.PI);
  const hipY = 0.54 + depth * 0.18;
  const hipX = 0.48 - depth * 0.05;
  const shoulderX = 0.5 + depth * 0.04;
  const shoulderY = hipY - 0.21 + depth * 0.04;
  const kneeX = 0.55 + depth * 0.05;
  const kneeY = 0.71 - depth * 0.02;

  const landmarks: LandmarkPoint[] = [
    { name: 'nose', x: shoulderX + 0.02, y: shoulderY - 0.08, z: 0, visibility: 0.99 },
    { name: 'left_shoulder', x: shoulderX - 0.03, y: shoulderY, z: -0.06, visibility: 0.98 },
    { name: 'right_shoulder', x: shoulderX + 0.03, y: shoulderY + 0.01, z: 0.06, visibility: 0.98 },
    { name: 'left_elbow', x: shoulderX + 0.07 * depth, y: shoulderY + 0.08 - depth * 0.05, z: -0.07, visibility: 0.95 },
    { name: 'left_wrist', x: shoulderX + 0.14 * depth + 0.02, y: shoulderY + 0.11 - depth * 0.1, z: -0.07, visibility: 0.94 },
    { name: 'right_elbow', x: shoulderX + 0.08 * depth + 0.02, y: shoulderY + 0.08 - depth * 0.05, z: 0.07, visibility: 0.95 },
    { name: 'right_wrist', x: shoulderX + 0.15 * depth + 0.03, y: shoulderY + 0.11 - depth * 0.1, z: 0.07, visibility: 0.94 },
    { name: 'left_hip', x: hipX - 0.02, y: hipY, z: -0.05, visibility: 0.98 },
    { name: 'right_hip', x: hipX + 0.02, y: hipY + 0.01, z: 0.05, visibility: 0.98 },
    { name: 'left_knee', x: kneeX - 0.02, y: kneeY, z: -0.05, visibility: 0.97 },
    { name: 'left_ankle', x: 0.5, y: 0.88, z: -0.05, visibility: 0.96 },
    { name: 'right_knee', x: kneeX + 0.02, y: kneeY + 0.01, z: 0.05, visibility: 0.97 },
    { name: 'right_ankle', x: 0.53, y: 0.88, z: 0.05, visibility: 0.96 },
  ];

  return { timestampMs, labelKey, landmarks };
}

function createPushupFrame(t: number, timestampMs: number, labelKey?: string): LandmarkFrame {
  // Horizontal plank push-up: high plank -> chest drop -> press back up
  const dip = Math.sin(t * Math.PI);
  const chestDrop = dip * 0.12;
  const hipDrop = dip * 0.08;

  const shoulderX = 0.64;
  const shoulderY = 0.56 + chestDrop;
  const hipX = 0.43;
  const hipY = 0.66 + hipDrop;

  const landmarks: LandmarkPoint[] = [
    { name: 'nose', x: 0.72, y: shoulderY - 0.02, z: 0, visibility: 0.97 },
    { name: 'left_shoulder', x: shoulderX - 0.01, y: shoulderY, z: -0.05, visibility: 0.98 },
    { name: 'right_shoulder', x: shoulderX + 0.02, y: shoulderY + 0.01, z: 0.05, visibility: 0.98 },
    { name: 'left_elbow', x: shoulderX - 0.05 * dip, y: (shoulderY + 0.85) / 2, z: -0.08, visibility: 0.96 },
    { name: 'left_wrist', x: 0.64, y: 0.85, z: -0.06, visibility: 0.97 },
    { name: 'right_elbow', x: shoulderX - 0.04 * dip + 0.02, y: (shoulderY + 0.85) / 2 + 0.01, z: 0.08, visibility: 0.96 },
    { name: 'right_wrist', x: 0.66, y: 0.85, z: 0.06, visibility: 0.97 },
    { name: 'left_hip', x: hipX, y: hipY, z: -0.04, visibility: 0.98 },
    { name: 'right_hip', x: hipX + 0.02, y: hipY + 0.01, z: 0.04, visibility: 0.98 },
    { name: 'left_knee', x: 0.3, y: 0.75 + dip * 0.04, z: -0.04, visibility: 0.96 },
    { name: 'left_ankle', x: 0.19, y: 0.84, z: -0.04, visibility: 0.95 },
    { name: 'right_knee', x: 0.32, y: 0.75 + dip * 0.04, z: 0.04, visibility: 0.96 },
    { name: 'right_ankle', x: 0.21, y: 0.84, z: 0.04, visibility: 0.95 },
  ];

  return { timestampMs, labelKey, landmarks };
}

function createPullupFrame(t: number, timestampMs: number, labelKey?: string): LandmarkFrame {
  // Overhead bar pull-up: wrists locked at y=0.16, body pulls upward cleanly
  const pull = Math.sin(t * Math.PI);
  const liftY = pull * 0.18;
  const shoulderY = 0.42 - liftY;
  const hipY = 0.63 - liftY;

  const landmarks: LandmarkPoint[] = [
    { name: 'nose', x: 0.5, y: shoulderY - 0.09, z: 0, visibility: 0.98 },
    { name: 'left_shoulder', x: 0.43, y: shoulderY, z: -0.03, visibility: 0.98 },
    { name: 'right_shoulder', x: 0.57, y: shoulderY, z: 0.03, visibility: 0.98 },
    { name: 'left_elbow', x: 0.39 - pull * 0.04, y: (0.17 + shoulderY) / 2 + pull * 0.05, z: -0.03, visibility: 0.96 },
    { name: 'left_wrist', x: 0.39, y: 0.17, z: -0.02, visibility: 0.98 },
    { name: 'right_elbow', x: 0.61 + pull * 0.04, y: (0.17 + shoulderY) / 2 + pull * 0.05, z: 0.03, visibility: 0.96 },
    { name: 'right_wrist', x: 0.61, y: 0.17, z: 0.02, visibility: 0.98 },
    { name: 'left_hip', x: 0.46, y: hipY, z: -0.02, visibility: 0.97 },
    { name: 'right_hip', x: 0.54, y: hipY, z: 0.02, visibility: 0.97 },
    { name: 'left_knee', x: 0.46, y: hipY + 0.16, z: -0.02, visibility: 0.95 },
    { name: 'left_ankle', x: 0.47, y: hipY + 0.3, z: -0.02, visibility: 0.94 },
    { name: 'right_knee', x: 0.54, y: hipY + 0.16, z: 0.02, visibility: 0.95 },
    { name: 'right_ankle', x: 0.53, y: hipY + 0.3, z: 0.02, visibility: 0.94 },
  ];

  return { timestampMs, labelKey, landmarks };
}

function createVerticalJumpFrame(t: number, timestampMs: number, labelKey?: string): LandmarkFrame {
  // Countermovement dip (0..0.3) -> airborne peak (0.55) -> soft landing (0.85..1)
  let bodyOffsetY = 0;
  let kneeBend = 0;
  let armRaise = 0;

  if (t < 0.3) {
    const p = Math.sin((t / 0.3) * Math.PI);
    kneeBend = p * 0.11;
    bodyOffsetY = p * 0.09;
    armRaise = -p * 0.08;
  } else if (t < 0.82) {
    const airT = (t - 0.3) / 0.52;
    const arc = Math.sin(airT * Math.PI);
    bodyOffsetY = -arc * 0.24;
    armRaise = arc * 0.26;
    kneeBend = 0;
  } else {
    const landT = (t - 0.82) / 0.18;
    const absorb = Math.sin(landT * Math.PI);
    bodyOffsetY = absorb * 0.07;
    kneeBend = absorb * 0.08;
  }

  const hipY = 0.55 + bodyOffsetY;
  const shoulderY = hipY - 0.19;
  const ankleY = Math.min(0.88, 0.88 + Math.min(0, bodyOffsetY));

  const landmarks: LandmarkPoint[] = [
    { name: 'nose', x: 0.5, y: shoulderY - 0.08, z: 0, visibility: 0.98 },
    { name: 'left_shoulder', x: 0.45, y: shoulderY, z: -0.04, visibility: 0.97 },
    { name: 'right_shoulder', x: 0.55, y: shoulderY, z: 0.04, visibility: 0.97 },
    { name: 'left_elbow', x: 0.41, y: shoulderY + 0.09 - armRaise * 0.7, z: -0.05, visibility: 0.95 },
    { name: 'left_wrist', x: 0.42, y: shoulderY + 0.16 - armRaise * 1.25, z: -0.05, visibility: 0.95 },
    { name: 'right_elbow', x: 0.59, y: shoulderY + 0.09 - armRaise * 0.7, z: 0.05, visibility: 0.95 },
    { name: 'right_wrist', x: 0.58, y: shoulderY + 0.16 - armRaise * 1.25, z: 0.05, visibility: 0.95 },
    { name: 'left_hip', x: 0.46, y: hipY, z: -0.03, visibility: 0.98 },
    { name: 'right_hip', x: 0.54, y: hipY, z: 0.03, visibility: 0.98 },
    { name: 'left_knee', x: 0.46 + kneeBend * 0.35, y: (hipY + ankleY) / 2 - kneeBend * 0.2, z: -0.03, visibility: 0.97 },
    { name: 'left_ankle', x: 0.46, y: ankleY, z: -0.03, visibility: 0.96 },
    { name: 'right_knee', x: 0.54 + kneeBend * 0.35, y: (hipY + ankleY) / 2 - kneeBend * 0.2, z: 0.03, visibility: 0.97 },
    { name: 'right_ankle', x: 0.54, y: ankleY, z: 0.03, visibility: 0.96 },
  ];

  return { timestampMs, labelKey, landmarks };
}

function buildSequence(
  builder: (t: number, timestampMs: number, labelKey?: string) => LandmarkFrame
): LandmarkFrame[] {
  return Array.from({ length: 24 }, (_, idx) => {
    const t = idx / 23;
    const timestampMs = Math.round(t * 3600);
    const labelKey =
      idx < 7 ? 'samples.phaseStart' : idx < 16 ? 'samples.phaseDrive' : 'samples.phaseTransition';
    return builder(t, timestampMs, labelKey);
  });
}

export const SAMPLE_SPRINT_FRAMES: LandmarkFrame[] = buildSequence(createSprintFrame);
export const SAMPLE_SQUAT_FRAMES: LandmarkFrame[] = buildSequence(createSquatFrame);
export const SAMPLE_PUSHUP_FRAMES: LandmarkFrame[] = buildSequence(createPushupFrame);
export const SAMPLE_PULLUP_FRAMES: LandmarkFrame[] = buildSequence(createPullupFrame);
export const SAMPLE_JUMP_FRAMES: LandmarkFrame[] = buildSequence(createVerticalJumpFrame);

export function getFramesForProtocol(protocolId: string): LandmarkFrame[] {
  switch (protocolId) {
    case 'proto_squat_depth':
      return SAMPLE_SQUAT_FRAMES;
    case 'proto_pushup_form':
      return SAMPLE_PUSHUP_FRAMES;
    case 'proto_pullup_rep':
      return SAMPLE_PULLUP_FRAMES;
    case 'proto_vertical_jump':
      return SAMPLE_JUMP_FRAMES;
    default:
      return SAMPLE_SPRINT_FRAMES;
  }
}

export function createSampleReceipt(sportId = 'sprint', protocolId = 'proto_sprint_drive'): EvidenceReceipt {
  const frames = getFramesForProtocol(protocolId);

  if (protocolId === 'proto_squat_depth') {
    return {
      sessionId: `sample-${sportId}-${Date.now()}`,
      protocolId,
      sportId,
      source: 'sample',
      startedAt: new Date(Date.now() - 4000).toISOString(),
      completedAt: new Date().toISOString(),
      durationMs: 3600,
      framesAnalyzed: frames.length,
      readinessScore: 95,
      qualityTier: 'sufficient',
      summaryKey: 'samples.summarySquat',
      fallbackSummary:
        'Controlled descent below parallel hip crease with knees tracking evenly over toes; steady heel contact throughout.',
      observations: [
        {
          id: 'obs-sq-1',
          timestampMs: 1650,
          labelKey: 'samples.obsSquatDepthLabel',
          fallbackLabel: 'Parallel squat depth',
          summaryKey: 'samples.obsSquatDepthSummary',
          fallbackSummary: 'Hip crease dropped smoothly below knee height at bottom pause.',
          confidence: 0.94,
          severity: 'positive',
          jointFocus: ['left_hip', 'left_knee', 'right_hip', 'right_knee'],
          metrics: { hipAngleDeg: 86, targetRange: '< 95 deg' },
        },
        {
          id: 'obs-sq-2',
          timestampMs: 2450,
          labelKey: 'samples.obsSquatTrackLabel',
          fallbackLabel: 'Knee-to-toe alignment',
          summaryKey: 'samples.obsSquatTrackSummary',
          fallbackSummary: 'Both knees stayed balanced over midfoot with minimal inward drift.',
          confidence: 0.91,
          severity: 'positive',
          jointFocus: ['left_knee', 'left_ankle', 'right_knee', 'right_ankle'],
          metrics: { valgusDriftPct: 4 },
        },
      ],
      timeline: [
        { id: 'tl-1', timestampMs: 300, phaseKey: 'samples.phaseStart', fallbackLabel: 'Set stance', status: 'good' },
        { id: 'tl-2', timestampMs: 1700, phaseKey: 'samples.phaseBottom', fallbackLabel: 'Bottom depth', status: 'good' },
        { id: 'tl-3', timestampMs: 3100, phaseKey: 'samples.phaseDrive', fallbackLabel: 'Stand-up drive', status: 'good' },
      ],
      reasonCodes: ['READY_OK'],
      landmarksSequence: frames,
      diagnostics: { adapterId: 'member2-sample-deterministic', exercise: 'squat', fps: 24, fullBodyCoveragePct: 99 },
    };
  }

  if (protocolId === 'proto_pushup_form') {
    return {
      sessionId: `sample-${sportId}-${Date.now()}`,
      protocolId,
      sportId,
      source: 'sample',
      startedAt: new Date(Date.now() - 4000).toISOString(),
      completedAt: new Date().toISOString(),
      durationMs: 3600,
      framesAnalyzed: frames.length,
      readinessScore: 92,
      qualityTier: 'sufficient',
      summaryKey: 'samples.summaryPushup',
      fallbackSummary:
        'Clean shoulder-hip-ankle plank alignment with controlled elbow bend; slight hip dip on final press.',
      observations: [
        {
          id: 'obs-pu-1',
          timestampMs: 1550,
          labelKey: 'samples.obsPushupDepthLabel',
          fallbackLabel: 'Chest lowering & elbow angle',
          summaryKey: 'samples.obsPushupDepthSummary',
          fallbackSummary: 'Elbows tracked near 45° from torso through the bottom hold.',
          confidence: 0.92,
          severity: 'positive',
          jointFocus: ['left_shoulder', 'left_elbow', 'left_wrist'],
          metrics: { elbowFlexDeg: 92 },
        },
        {
          id: 'obs-pu-2',
          timestampMs: 2800,
          labelKey: 'samples.obsPushupPlankLabel',
          fallbackLabel: 'Mid-torso plank line',
          summaryKey: 'samples.obsPushupPlankSummary',
          fallbackSummary: 'Minor lower-back sag appeared during press lockout; brace core steadily.',
          confidence: 0.86,
          severity: 'caution',
          jointFocus: ['left_hip', 'left_shoulder', 'left_ankle'],
          metrics: { plankDeviationDeg: 6 },
        },
      ],
      timeline: [
        { id: 'tl-1', timestampMs: 350, phaseKey: 'samples.phaseStart', fallbackLabel: 'High plank', status: 'good' },
        { id: 'tl-2', timestampMs: 1650, phaseKey: 'samples.phaseBottom', fallbackLabel: 'Chest depth', status: 'good' },
        { id: 'tl-3', timestampMs: 2950, phaseKey: 'samples.phaseTransition', fallbackLabel: 'Press lockout', status: 'attention' },
      ],
      reasonCodes: ['READY_OK'],
      landmarksSequence: frames,
      diagnostics: { adapterId: 'member2-sample-deterministic', exercise: 'pushup', fps: 24, fullBodyCoveragePct: 97 },
    };
  }

  if (protocolId === 'proto_pullup_rep') {
    return {
      sessionId: `sample-${sportId}-${Date.now()}`,
      protocolId,
      sportId,
      source: 'sample',
      startedAt: new Date(Date.now() - 4000).toISOString(),
      completedAt: new Date().toISOString(),
      durationMs: 3600,
      framesAnalyzed: frames.length,
      readinessScore: 93,
      qualityTier: 'sufficient',
      summaryKey: 'samples.summaryPullup',
      fallbackSummary:
        'Full dead-hang start with symmetrical elbow pull clearing bar height and controlled lowering.',
      observations: [
        {
          id: 'obs-pl-1',
          timestampMs: 1750,
          labelKey: 'samples.obsPullupPeakLabel',
          fallbackLabel: 'Top chin clearance',
          summaryKey: 'samples.obsPullupPeakSummary',
          fallbackSummary: 'Shoulders stayed packed down while clearing bar height smoothly.',
          confidence: 0.93,
          severity: 'positive',
          jointFocus: ['nose', 'left_shoulder', 'right_shoulder'],
          metrics: { barClearance: 'pass' },
        },
        {
          id: 'obs-pl-2',
          timestampMs: 3000,
          labelKey: 'samples.obsPullupHangLabel',
          fallbackLabel: 'Controlled eccentric return',
          summaryKey: 'samples.obsPullupHangSummary',
          fallbackSummary: 'Elbows returned cleanly to near-full extension without swing.',
          confidence: 0.89,
          severity: 'positive',
          jointFocus: ['left_elbow', 'right_elbow', 'left_hip'],
          metrics: { swayPct: 3 },
        },
      ],
      timeline: [
        { id: 'tl-1', timestampMs: 300, phaseKey: 'samples.phaseStart', fallbackLabel: 'Dead hang', status: 'good' },
        { id: 'tl-2', timestampMs: 1750, phaseKey: 'samples.phasePeak', fallbackLabel: 'Top pull', status: 'good' },
        { id: 'tl-3', timestampMs: 3100, phaseKey: 'samples.phaseTransition', fallbackLabel: 'Controlled lower', status: 'good' },
      ],
      reasonCodes: ['READY_OK'],
      landmarksSequence: frames,
      diagnostics: { adapterId: 'member2-sample-deterministic', exercise: 'pullup', fps: 24, fullBodyCoveragePct: 98 },
    };
  }

  if (protocolId === 'proto_vertical_jump') {
    return {
      sessionId: `sample-${sportId}-${Date.now()}`,
      protocolId,
      sportId,
      source: 'sample',
      startedAt: new Date(Date.now() - 4000).toISOString(),
      completedAt: new Date().toISOString(),
      durationMs: 3600,
      framesAnalyzed: frames.length,
      readinessScore: 94,
      qualityTier: 'sufficient',
      summaryKey: 'samples.summaryJump',
      fallbackSummary:
        'Explosive triple-extension takeoff with coordinated overhead arm swing and soft knee-absorbed landing.',
      observations: [
        {
          id: 'obs-vj-1',
          timestampMs: 1950,
          labelKey: 'samples.obsJumpApexLabel',
          fallbackLabel: 'Takeoff extension & apex',
          summaryKey: 'samples.obsJumpApexSummary',
          fallbackSummary: 'Hips, knees, and ankles extended together cleanly at takeoff.',
          confidence: 0.94,
          severity: 'positive',
          jointFocus: ['left_hip', 'left_knee', 'left_ankle', 'left_wrist'],
          metrics: { estJumpHeightCm: 48 },
        },
        {
          id: 'obs-vj-2',
          timestampMs: 3150,
          labelKey: 'samples.obsJumpLandLabel',
          fallbackLabel: 'Landing absorption',
          summaryKey: 'samples.obsJumpLandSummary',
          fallbackSummary: 'Landed softly on forefoot with knees bending symmetrically.',
          confidence: 0.9,
          severity: 'positive',
          jointFocus: ['left_knee', 'right_knee', 'left_ankle'],
          metrics: { landingSymmetryPct: 94 },
        },
      ],
      timeline: [
        { id: 'tl-1', timestampMs: 550, phaseKey: 'samples.phaseStart', fallbackLabel: 'Countermovement', status: 'good' },
        { id: 'tl-2', timestampMs: 1950, phaseKey: 'samples.phasePeak', fallbackLabel: 'Airborne apex', status: 'good' },
        { id: 'tl-3', timestampMs: 3150, phaseKey: 'samples.phaseTransition', fallbackLabel: 'Soft landing', status: 'good' },
      ],
      reasonCodes: ['READY_OK'],
      landmarksSequence: frames,
      diagnostics: { adapterId: 'member2-sample-deterministic', exercise: 'vertical_jump', fps: 24, fullBodyCoveragePct: 98 },
    };
  }

  return {
    sessionId: `sample-${sportId}-${Date.now()}`,
    protocolId,
    sportId,
    source: 'sample',
    startedAt: new Date(Date.now() - 4000).toISOString(),
    completedAt: new Date().toISOString(),
    durationMs: 3600,
    framesAnalyzed: frames.length,
    readinessScore: 94,
    qualityTier: 'sufficient',
    summaryKey: 'samples.summarySprint',
    fallbackSummary:
      'Strong forward shin lean in the drive phase with steady knee lift; minor early torso rise after stride two.',
    observations: [
      {
        id: 'obs-1',
        timestampMs: 900,
        labelKey: 'samples.obs1Label',
        fallbackLabel: 'Drive-phase shin angle',
        summaryKey: 'samples.obs1Summary',
        fallbackSummary: 'Front shin held near 46 degrees at push-off, generating clean horizontal acceleration.',
        confidence: 0.93,
        severity: 'positive',
        jointFocus: ['left_knee', 'left_ankle', 'left_hip'],
        metrics: { shinAngleDeg: 46, targetRange: '42-50 deg' },
      },
      {
        id: 'obs-2',
        timestampMs: 1950,
        labelKey: 'samples.obs2Label',
        fallbackLabel: 'Knee lift symmetry',
        summaryKey: 'samples.obs2Summary',
        fallbackSummary: 'Left and right knee drive peaked consistently around hip height across steps 1–3.',
        confidence: 0.89,
        severity: 'positive',
        jointFocus: ['left_knee', 'right_knee'],
        metrics: { symmetryPct: 92 },
      },
      {
        id: 'obs-3',
        timestampMs: 3100,
        labelKey: 'samples.obs3Label',
        fallbackLabel: 'Torso transition',
        summaryKey: 'samples.obs3Summary',
        fallbackSummary: 'Chest rose slightly early on step 3; hold eyes down for two meters longer.',
        confidence: 0.85,
        severity: 'caution',
        jointFocus: ['left_shoulder', 'right_shoulder', 'nose'],
        metrics: { torsoRiseStep: 3 },
      },
    ],
    timeline: [
      {
        id: 'tl-1',
        timestampMs: 300,
        phaseKey: 'samples.phaseStart',
        fallbackLabel: 'Set stance',
        status: 'good',
      },
      {
        id: 'tl-2',
        timestampMs: 1400,
        phaseKey: 'samples.phaseDrive',
        fallbackLabel: 'First-step drive',
        status: 'good',
      },
      {
        id: 'tl-3',
        timestampMs: 3000,
        phaseKey: 'samples.phaseTransition',
        fallbackLabel: 'Upright transition',
        status: 'attention',
      },
    ],
    reasonCodes: ['READY_OK'],
    landmarksSequence: frames,
    diagnostics: {
      adapterId: 'member2-sample-deterministic',
      fps: 24,
      lightingLuxEst: 'daylight',
      fullBodyCoveragePct: 98,
    },
  };
}

export const EXAMPLE_SPORTS_CATALOG: SportCatalogEntry[] = [
  {
    id: 'sprint',
    slug: 'track-sprint-start',
    titleKey: 'discover.sports.sprint.title',
    subtitleKey: 'discover.sports.sprint.subtitle',
    interests: ['speed', 'endurance'],
    spaceRequired: 'ground',
    equipment: 'none',
    image: '/images/sport-athletics.jpg',
    imageAltKey: 'discover.sports.sprint.alt',
    protocolId: 'proto_sprint_drive',
    lessonId: 'sprint_drive',
    isExampleEntry: true,
  },
  {
    id: 'squat',
    slug: 'bodyweight-squat',
    titleKey: 'discover.sports.squat.title',
    subtitleKey: 'discover.sports.squat.subtitle',
    interests: ['endurance', 'precision'],
    spaceRequired: 'compact',
    equipment: 'none',
    image: '/images/exercise-squat.svg',
    imageAltKey: 'discover.sports.squat.alt',
    protocolId: 'proto_squat_depth',
    lessonId: 'squat_depth',
    isExampleEntry: true,
  },
  {
    id: 'pushup',
    slug: 'pushup-core-form',
    titleKey: 'discover.sports.pushup.title',
    subtitleKey: 'discover.sports.pushup.subtitle',
    interests: ['endurance', 'precision'],
    spaceRequired: 'compact',
    equipment: 'none',
    image: '/images/exercise-pushup.svg',
    imageAltKey: 'discover.sports.pushup.alt',
    protocolId: 'proto_pushup_form',
    lessonId: 'pushup_form',
    isExampleEntry: true,
  },
  {
    id: 'pullup',
    slug: 'pullup-upper-strength',
    titleKey: 'discover.sports.pullup.title',
    subtitleKey: 'discover.sports.pullup.subtitle',
    interests: ['endurance', 'precision'],
    spaceRequired: 'compact',
    equipment: 'minimal',
    image: '/images/exercise-pullup.jpg',
    imageAltKey: 'discover.sports.pullup.alt',
    protocolId: 'proto_pullup_rep',
    lessonId: 'pullup_rep',
    isExampleEntry: true,
  },
  {
    id: 'vertical_jump',
    slug: 'vertical-jump-power',
    titleKey: 'discover.sports.vertical_jump.title',
    subtitleKey: 'discover.sports.vertical_jump.subtitle',
    interests: ['speed', 'agility'],
    spaceRequired: 'compact',
    equipment: 'none',
    image: '/images/exercise-vertical-jump.jpg',
    imageAltKey: 'discover.sports.vertical_jump.alt',
    protocolId: 'proto_vertical_jump',
    lessonId: 'vertical_jump_power',
    isExampleEntry: true,
  },
  {
    id: 'flamingo',
    slug: 'flamingo-balance-test',
    titleKey: 'discover.sports.flamingo.title',
    subtitleKey: 'discover.sports.flamingo.subtitle',
    interests: ['precision', 'agility'],
    spaceRequired: 'compact',
    equipment: 'none',
    image: '/images/hero-camera-setup.jpg',
    imageAltKey: 'discover.sports.flamingo.alt',
    protocolId: 'proto_flamingo_balance',
    lessonId: 'sprint_drive',
    isExampleEntry: true,
  },
  {
    id: 'badminton',
    slug: 'badminton-footwork-clear',
    titleKey: 'discover.sports.badminton.title',
    subtitleKey: 'discover.sports.badminton.subtitle',
    interests: ['agility', 'precision'],
    spaceRequired: 'court',
    equipment: 'standard',
    image: '/images/sport-badminton.jpg',
    imageAltKey: 'discover.sports.badminton.alt',
    protocolId: 'proto_badminton_lunge',
    lessonId: 'badminton_lunge',
    isExampleEntry: true,
  },
  {
    id: 'kabaddi',
    slug: 'kabaddi-raid-agility',
    titleKey: 'discover.sports.kabaddi.title',
    subtitleKey: 'discover.sports.kabaddi.subtitle',
    interests: ['agility', 'team', 'speed'],
    spaceRequired: 'compact',
    equipment: 'none',
    image: '/images/sport-kabaddi.jpg',
    imageAltKey: 'discover.sports.kabaddi.alt',
    protocolId: 'proto_kabaddi_agility',
    lessonId: 'kabaddi_agility',
    isExampleEntry: true,
  },
  {
    id: 'cricket',
    slug: 'cricket-fast-bowling-stride',
    titleKey: 'discover.sports.cricket.title',
    subtitleKey: 'discover.sports.cricket.subtitle',
    interests: ['precision', 'team', 'speed'],
    spaceRequired: 'ground',
    equipment: 'standard',
    image: '/images/sport-cricket.jpg',
    imageAltKey: 'discover.sports.cricket.alt',
    protocolId: 'proto_cricket_stride',
    lessonId: 'cricket_stride',
    isExampleEntry: true,
  },
  {
    id: 'football',
    slug: 'football-close-control-dribble',
    titleKey: 'discover.sports.football.title',
    subtitleKey: 'discover.sports.football.subtitle',
    interests: ['agility', 'team', 'endurance'],
    spaceRequired: 'compact',
    equipment: 'minimal',
    image: '/images/sport-football.jpg',
    imageAltKey: 'discover.sports.football.alt',
    protocolId: 'proto_football_dribble',
    lessonId: 'football_dribble',
    isExampleEntry: true,
  },
];

export const EXAMPLE_LESSONS: LessonEntry[] = [
  {
    id: 'sprint_drive',
    sportId: 'sprint',
    titleKey: 'learn.lessons.sprint_drive.title',
    summaryKey: 'learn.lessons.sprint_drive.summary',
    durationLabel: '3 min',
    coachReviewed: true,
    protocolId: 'proto_sprint_drive',
    transcriptKey: 'learn.lessons.sprint_drive.transcript',
    relatedSkillIds: ['vertical_jump_power', 'squat_depth'],
    cues: [
      { id: 'c1', timestampMs: 300, cueKey: 'samples.phaseStart', fallbackCue: 'Angle front shin at 45°' },
      { id: 'c2', timestampMs: 1400, cueKey: 'samples.phaseDrive', fallbackCue: 'Drive knee to hip height' },
      { id: 'c3', timestampMs: 2800, cueKey: 'samples.phaseTransition', fallbackCue: 'Rise smoothly after stride 3' },
    ],
    demoKeyframes: SAMPLE_SPRINT_FRAMES,
    audioAssetStatus: 'synthesized_tts_fallback',
  },
  {
    id: 'squat_depth',
    sportId: 'squat',
    titleKey: 'learn.lessons.squat_depth.title',
    summaryKey: 'learn.lessons.squat_depth.summary',
    durationLabel: '3 min',
    coachReviewed: true,
    protocolId: 'proto_squat_depth',
    transcriptKey: 'learn.lessons.squat_depth.transcript',
    relatedSkillIds: ['vertical_jump_power', 'pushup_form'],
    cues: [
      { id: 'c1', timestampMs: 300, cueKey: 'samples.phaseStart', fallbackCue: 'Brace core and hinge hips back' },
      { id: 'c2', timestampMs: 1700, cueKey: 'samples.phaseBottom', fallbackCue: 'Reach parallel hip crease' },
      { id: 'c3', timestampMs: 3000, cueKey: 'samples.phaseDrive', fallbackCue: 'Drive evenly through midfoot' },
    ],
    demoKeyframes: SAMPLE_SQUAT_FRAMES,
    audioAssetStatus: 'synthesized_tts_fallback',
  },
  {
    id: 'pushup_form',
    sportId: 'pushup',
    titleKey: 'learn.lessons.pushup_form.title',
    summaryKey: 'learn.lessons.pushup_form.summary',
    durationLabel: '3 min',
    coachReviewed: true,
    protocolId: 'proto_pushup_form',
    transcriptKey: 'learn.lessons.pushup_form.transcript',
    relatedSkillIds: ['pullup_rep', 'squat_depth'],
    cues: [
      { id: 'c1', timestampMs: 300, cueKey: 'samples.phaseStart', fallbackCue: 'Lock straight plank alignment' },
      { id: 'c2', timestampMs: 1650, cueKey: 'samples.phaseBottom', fallbackCue: 'Tuck elbows near 45°' },
      { id: 'c3', timestampMs: 2950, cueKey: 'samples.phaseTransition', fallbackCue: 'Press chest & hips together' },
    ],
    demoKeyframes: SAMPLE_PUSHUP_FRAMES,
    audioAssetStatus: 'synthesized_tts_fallback',
  },
  {
    id: 'pullup_rep',
    sportId: 'pullup',
    titleKey: 'learn.lessons.pullup_rep.title',
    summaryKey: 'learn.lessons.pullup_rep.summary',
    durationLabel: '4 min',
    coachReviewed: true,
    protocolId: 'proto_pullup_rep',
    transcriptKey: 'learn.lessons.pullup_rep.transcript',
    relatedSkillIds: ['pushup_form', 'vertical_jump_power'],
    cues: [
      { id: 'c1', timestampMs: 300, cueKey: 'samples.phaseStart', fallbackCue: 'Pack shoulders from dead hang' },
      { id: 'c2', timestampMs: 1750, cueKey: 'samples.phasePeak', fallbackCue: 'Drive elbows down past ribs' },
      { id: 'c3', timestampMs: 3100, cueKey: 'samples.phaseTransition', fallbackCue: 'Lower under steady control' },
    ],
    demoKeyframes: SAMPLE_PULLUP_FRAMES,
    audioAssetStatus: 'synthesized_tts_fallback',
  },
  {
    id: 'vertical_jump_power',
    sportId: 'vertical_jump',
    titleKey: 'learn.lessons.vertical_jump_power.title',
    summaryKey: 'learn.lessons.vertical_jump_power.summary',
    durationLabel: '3 min',
    coachReviewed: true,
    protocolId: 'proto_vertical_jump',
    transcriptKey: 'learn.lessons.vertical_jump_power.transcript',
    relatedSkillIds: ['squat_depth', 'sprint_drive'],
    cues: [
      { id: 'c1', timestampMs: 550, cueKey: 'samples.phaseStart', fallbackCue: 'Quick hip-back arm swing dip' },
      { id: 'c2', timestampMs: 1950, cueKey: 'samples.phasePeak', fallbackCue: 'Extend hips, knees & reach high' },
      { id: 'c3', timestampMs: 3150, cueKey: 'samples.phaseTransition', fallbackCue: 'Absorb landing softly' },
    ],
    demoKeyframes: SAMPLE_JUMP_FRAMES,
    audioAssetStatus: 'synthesized_tts_fallback',
  },
  {
    id: 'badminton_lunge',
    sportId: 'badminton',
    titleKey: 'learn.lessons.badminton_lunge.title',
    summaryKey: 'learn.lessons.badminton_lunge.summary',
    durationLabel: '4 min',
    coachReviewed: true,
    protocolId: 'proto_badminton_lunge',
    transcriptKey: 'learn.lessons.badminton_lunge.transcript',
    relatedSkillIds: ['kabaddi_agility', 'vertical_jump_power'],
    cues: [
      { id: 'c1', timestampMs: 400, cueKey: 'samples.phaseStart', fallbackCue: 'Light split-step bounce' },
      { id: 'c2', timestampMs: 1800, cueKey: 'samples.phaseDrive', fallbackCue: 'Turn hips and extend high' },
    ],
    demoKeyframes: SAMPLE_JUMP_FRAMES,
    audioAssetStatus: 'pending_studio_audio',
  },
  {
    id: 'kabaddi_agility',
    sportId: 'kabaddi',
    titleKey: 'learn.lessons.kabaddi_agility.title',
    summaryKey: 'learn.lessons.kabaddi_agility.summary',
    durationLabel: '3 min',
    coachReviewed: true,
    protocolId: 'proto_kabaddi_agility',
    transcriptKey: 'learn.lessons.kabaddi_agility.transcript',
    relatedSkillIds: ['football_dribble', 'squat_depth'],
    cues: [
      { id: 'c1', timestampMs: 500, cueKey: 'samples.phaseStart', fallbackCue: 'Sink hips with forefoot balance' },
      { id: 'c2', timestampMs: 2000, cueKey: 'samples.phaseDrive', fallbackCue: 'Keep shoulders inside knee base' },
    ],
    demoKeyframes: SAMPLE_SQUAT_FRAMES,
    audioAssetStatus: 'pending_studio_audio',
  },
  {
    id: 'cricket_stride',
    sportId: 'cricket',
    titleKey: 'learn.lessons.cricket_stride.title',
    summaryKey: 'learn.lessons.cricket_stride.summary',
    durationLabel: '4 min',
    coachReviewed: true,
    protocolId: 'proto_cricket_stride',
    transcriptKey: 'learn.lessons.cricket_stride.transcript',
    relatedSkillIds: ['sprint_drive', 'vertical_jump_power'],
    cues: [
      { id: 'c1', timestampMs: 600, cueKey: 'samples.phaseStart', fallbackCue: 'Align back foot to crease' },
      { id: 'c2', timestampMs: 2200, cueKey: 'samples.phaseDrive', fallbackCue: 'Brace front heel firmly' },
    ],
    demoKeyframes: SAMPLE_SPRINT_FRAMES,
    audioAssetStatus: 'pending_studio_audio',
  },
  {
    id: 'football_dribble',
    sportId: 'football',
    titleKey: 'learn.lessons.football_dribble.title',
    summaryKey: 'learn.lessons.football_dribble.summary',
    durationLabel: '3 min',
    coachReviewed: true,
    protocolId: 'proto_football_dribble',
    transcriptKey: 'learn.lessons.football_dribble.transcript',
    relatedSkillIds: ['kabaddi_agility', 'sprint_drive'],
    cues: [
      { id: 'c1', timestampMs: 500, cueKey: 'samples.phaseStart', fallbackCue: 'Soft knees and quick ankle taps' },
      { id: 'c2', timestampMs: 2100, cueKey: 'samples.phaseTransition', fallbackCue: 'Scan forward every two touches' },
    ],
    demoKeyframes: SAMPLE_SPRINT_FRAMES,
    audioAssetStatus: 'pending_studio_audio',
  },
];
