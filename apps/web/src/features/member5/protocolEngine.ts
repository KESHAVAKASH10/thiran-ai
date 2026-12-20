import { z } from 'zod';

export type Member5Locale = 'en-IN' | 'ta-IN';

export const LocalizedTextSchema = z.object({
  'en-IN': z.string().min(1),
  'ta-IN': z.string().min(1),
});
export type LocalizedText = z.infer<typeof LocalizedTextSchema>;

export const ReferenceSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  source: z.string().min(1),
  url: z.string().url().optional(),
  note: z.string().optional(),
});
export type Reference = z.infer<typeof ReferenceSchema>;

export const ProtocolPhaseSchema = z.object({
  id: z.string().min(1),
  label: LocalizedTextSchema,
  description: LocalizedTextSchema,
});

export const EvidenceRequirementSchema = z.object({
  minVisibility: z.number().min(0).max(1),
  minPresence: z.number().min(0).max(1),
  minFrames: z.number().int().min(1),
  maxGapMs: z.number().positive(),
});

export const AssessmentProtocolSchema = z.object({
  id: z.string().min(1),
  version: z.string().regex(/^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/i),
  name: LocalizedTextSchema,
  reviewStatus: z.enum(['experimental', 'coach-reviewed']),
  requiredLandmarks: z.array(z.string().min(1)).min(1),
  phases: z.array(ProtocolPhaseSchema).min(1),
  evidenceRequirements: EvidenceRequirementSchema,
  supportedViews: z.array(z.string().min(1)).min(1),
  limitations: z.array(LocalizedTextSchema).min(1),
  reasonCodes: z.array(z.string().min(1)).min(1),
  references: z.array(ReferenceSchema).default([]),
});
export type AssessmentProtocol = z.infer<typeof AssessmentProtocolSchema>;

export interface ReasonExplanation {
  code: string;
  kind: 'unavailable' | 'incomplete' | 'setup' | 'status';
  title: LocalizedText;
  whatHappened: LocalizedText;
  whyItMatters: LocalizedText;
  nextAction: LocalizedText;
  limitation: LocalizedText;
}

/**
 * Localized Member 5 Feedback Intelligence registry.
 * Clearly distinguishes unavailable measurements from incomplete movements.
 */
export const REASON_EXPLANATIONS: Record<string, ReasonExplanation> = {
  CAMERA_NOT_READY: {
    code: 'CAMERA_NOT_READY',
    kind: 'setup',
    title: { 'en-IN': 'Camera framing needed', 'ta-IN': 'கேமரா கோணம் சரிசெய்ய வேண்டும்' },
    whatHappened: {
      'en-IN': 'The camera framing or lighting is not ready for assessment yet.',
      'ta-IN': 'மதிப்பீட்டிற்குக் கேமரா கோணம் அல்லது வெளிச்சம் இன்னும் தயாராக இல்லை.',
    },
    whyItMatters: {
      'en-IN': 'Clear framing helps the engine observe your full movement accurately without guessing.',
      'ta-IN': 'தெளிவான காட்சி இயக்கத்தை யூகிக்காமல் துல்லியமாகக் கவனிக்க உதவுகிறது.',
    },
    nextAction: {
      'en-IN': 'Adjust the camera framing and step back until your body fits inside the guide.',
      'ta-IN': 'கேமராவின் கோணத்தைச் சரிசெய்து முழு உடலும் தெரியும்படி பின்னால் செல்லவும்.',
    },
    limitation: {
      'en-IN': 'Single-camera checks depend on visible framing and lighting.',
      'ta-IN': 'ஒற்றை கேமரா மதிப்பீடு வெளிச்சம் மற்றும் கோணத்தைப் பொறுத்தது.',
    },
  },
  TRACKING_LOST: {
    code: 'TRACKING_LOST',
    kind: 'unavailable',
    title: { 'en-IN': 'Tracking paused (unavailable)', 'ta-IN': 'கண்காணிப்பு இடைநிறுத்தப்பட்டது' },
    whatHappened: {
      'en-IN': 'Movement tracking was interrupted because the person left the frame or became obscured.',
      'ta-IN': 'பயிற்சி செய்பவர் காட்சியிலிருந்து விலகியதால் அல்லது மறைந்ததால் கண்காணிப்பு தடைப்பட்டது.',
    },
    whyItMatters: {
      'en-IN': 'A missing interval is never treated as a completed or invalid repetition.',
      'ta-IN': 'காணப்படாத இடைவெளி ஒரு முழுமையான அல்லது தவறான முயற்சியாகக் கருதப்படாது.',
    },
    nextAction: {
      'en-IN': 'Return to the camera view and wait for the ready signal before resuming.',
      'ta-IN': 'கேமரா காட்சிக்குள் திரும்பித் தயார் சிக்னலுக்குப் பிறகு தொடரவும்.',
    },
    limitation: {
      'en-IN': 'Occluded frames cannot be reconstructed as verified observations.',
      'ta-IN': 'மறைக்கப்பட்ட பிரேம்கள் உறுதிப்படுத்தப்பட்ட தகவலாகக் கருதப்படாது.',
    },
  },
  INSUFFICIENT_EVIDENCE: {
    code: 'INSUFFICIENT_EVIDENCE',
    kind: 'unavailable',
    title: { 'en-IN': 'Insufficient movement evidence', 'ta-IN': 'போதுமான இயக்க ஆதாரம் இல்லை' },
    whatHappened: {
      'en-IN': 'Important movement landmarks were unavailable or confidence was too low.',
      'ta-IN': 'முக்கிய இயக்கப் புள்ளிகள் கிடைக்கவில்லை அல்லது நம்பகத்தன்மை குறைவாக இருந்தது.',
    },
    whyItMatters: {
      'en-IN': 'Thiran reports uncertainty honestly instead of inventing missing scores.',
      'ta-IN': 'திறன் காணாத மதிப்புகளை உருவாக்காமல் நேர்மையாக நிச்சயமற்ற தன்மையைக் காட்டுகிறது.',
    },
    nextAction: {
      'en-IN': 'Review the highlighted timeline segment and keep key joints visible.',
      'ta-IN': 'காலவரிசையின் குறிப்பிட்ட பகுதியைச் சரிபார்த்து முக்கிய மூட்டுகள் தெரியும்படி நிற்கவும்.',
    },
    limitation: {
      'en-IN': 'Unavailable evidence is different from an incorrect movement.',
      'ta-IN': 'தகவல் கிடைக்காதது தவறான இயக்கத்திற்குச் சமமல்ல.',
    },
  },
  SQUAT_DEPTH_NOT_REACHED: {
    code: 'SQUAT_DEPTH_NOT_REACHED',
    kind: 'incomplete',
    title: { 'en-IN': 'Squat depth incomplete', 'ta-IN': 'ஸ்குவாட் ஆழம் முழுமையடையவில்லை' },
    whatHappened: {
      'en-IN': 'The observed knee bend did not reach the configured depth before standing up.',
      'ta-IN': 'எழுவதற்கு முன் முழங்கால் வளைவு நிர்ணயித்த ஆழத்தை அடையவில்லை.',
    },
    whyItMatters: {
      'en-IN': 'Full range of motion ensures consistent repetition comparisons over time.',
      'ta-IN': 'முழு இயக்க வீச்சு காலப்போக்கில் சீரான ஒப்பீட்டிற்கு உதவுகிறது.',
    },
    nextAction: {
      'en-IN': 'Lower smoothly with knees bending deeper only within a comfortable range.',
      'ta-IN': 'வசதியான வரம்பில் முழங்கால்களைச் சற்று ஆழமாக வளைத்து இறங்கவும்.',
    },
    limitation: {
      'en-IN': 'Projected 2D angles depend on camera side-view alignment.',
      'ta-IN': '2D கோணங்கள் பக்கவாட்டுக் கேமரா கோணத்தைப் பொறுத்தவை.',
    },
  },
  SESSION_PAUSED: {
    code: 'SESSION_PAUSED',
    kind: 'status',
    title: { 'en-IN': 'Session paused', 'ta-IN': 'அமர்வு இடைநிறுத்தப்பட்டது' },
    whatHappened: {
      'en-IN': 'Your session is paused safely without losing completed observations.',
      'ta-IN': 'முடிந்த பதிவுகளை இழக்காமல் உங்கள் அமர்வு பாதுகாப்பாக நிறுத்தப்பட்டுள்ளது.',
    },
    whyItMatters: {
      'en-IN': 'You stay in control of when to resume or review your session.',
      'ta-IN': 'எப்போது தொடர்வது அல்லது சரிபார்ப்பது என்பது உங்கள் கட்டுப்பாட்டில் உள்ளது.',
    },
    nextAction: {
      'en-IN': 'Tap Resume when framing is ready.',
      'ta-IN': 'கோணம் தயாரானதும் மீண்டும் தொடரவும்.',
    },
    limitation: {
      'en-IN': 'Partial repetitions during interruption are discarded rather than guessed.',
      'ta-IN': 'தடையின்போது நடந்த அரை முயற்சிகள் யூகிக்கப்படாமல் நீக்கப்படும்.',
    },
  },
  SESSION_COMPLETE: {
    code: 'SESSION_COMPLETE',
    kind: 'status',
    title: { 'en-IN': 'Session complete', 'ta-IN': 'அமர்வு நிறைவடைந்தது' },
    whatHappened: {
      'en-IN': 'Your movement session finished and observations are ready to review.',
      'ta-IN': 'உங்கள் இயக்க அமர்வு நிறைவடைந்து பதிவுகள் சரிபார்க்கத் தயாராக உள்ளன.',
    },
    whyItMatters: {
      'en-IN': 'Reviewing evidence helps connect what you felt with what the camera observed.',
      'ta-IN': 'ஆதாரத்தைச் சரிபார்ப்பது உங்கள் உணர்வையும் கேமரா பதிவையும் இணைக்க உதவுகிறது.',
    },
    nextAction: {
      'en-IN': 'Open the timeline to inspect observations or practice a related lesson.',
      'ta-IN': 'பதிவுகளைப் பார்க்க காலவரிசையைத் திறக்கவும் அல்லது தொடர்புடைய பாடத்தைப் படிக்கவும்.',
    },
    limitation: {
      'en-IN': 'Single-camera observations are educational feedback, not medical judgment.',
      'ta-IN': 'ஒற்றை கேமரா பதிவுகள் கல்வி வழிகாட்டுதல் மட்டுமே; மருத்துவத் தீர்ப்பு அல்ல.',
    },
  },
  REVIEW_AVAILABLE: {
    code: 'REVIEW_AVAILABLE',
    kind: 'status',
    title: { 'en-IN': 'Review available', 'ta-IN': 'மறுஆய்வு தயாராக உள்ளது' },
    whatHappened: {
      'en-IN': 'You can now inspect the timeline markers and supporting observations.',
      'ta-IN': 'காலவரிசைக் குறியீடுகள் மற்றும் ஆதாரப் பதிவுகளை இப்போது பார்க்கலாம்.',
    },
    whyItMatters: {
      'en-IN': 'Transparent feedback lets athletes and coaches verify every observation.',
      'ta-IN': 'வெளிப்படையான கருத்து வீரர்களுக்கும் பயிற்சியாளர்களுக்கும் சரிபார்க்க உதவுகிறது.',
    },
    nextAction: {
      'en-IN': 'Select any marker on the timeline to jump to its explanation.',
      'ta-IN': 'விளக்கத்தைக் காண காலவரிசையில் உள்ள எந்தக் குறியீட்டையும் தேர்வு செய்யவும்.',
    },
    limitation: {
      'en-IN': 'Sample reviews are clearly labeled separately from personal sessions.',
      'ta-IN': 'மாதிரிப் பதிவுகள் தனிப்பட்ட அமர்வுகளிலிருந்து தெளிவாகப் பிரிக்கப்பட்டுள்ளன.',
    },
  },
  CAMERA_OFF: {
    code: 'CAMERA_OFF',
    kind: 'status',
    title: { 'en-IN': 'Camera is off', 'ta-IN': 'கேமரா அணைக்கப்பட்டுள்ளது' },
    whatHappened: {
      'en-IN': 'No camera track is currently active on this device.',
      'ta-IN': 'இந்தச் சாதனத்தில் தற்போது எந்தக் கேமராவும் இயங்கவில்லை.',
    },
    whyItMatters: {
      'en-IN': 'Camera access only starts after your explicit action and stops cleanly on exit.',
      'ta-IN': 'உங்கள் அனுமதியுடன் மட்டுமே கேமரா தொடங்கும்; வெளியேறும்போது நிறுத்தப்படும்.',
    },
    nextAction: {
      'en-IN': 'Use a sample session or start camera setup when ready.',
      'ta-IN': 'மாதிரி அமர்வைப் பயன்படுத்தவும் அல்லது தயாரானதும் கேமரா அமைப்பைத் தொடங்கவும்.',
    },
    limitation: {
      'en-IN': 'Raw video stays on your device.',
      'ta-IN': 'மூலக் காணொளி உங்கள் சாதனத்திலேயே இருக்கும்.',
    },
  },
};

export function explainReasonCode(
  code: string,
  locale: Member5Locale,
  timeRangeMs?: { startMs: number; endMs: number }
): {
  code: string;
  kind: ReasonExplanation['kind'];
  title: string;
  whatHappened: string;
  whyItMatters: string;
  nextAction: string;
  limitation: string;
  timeRangeLabel?: string;
} {
  const entry = REASON_EXPLANATIONS[code];
  const timeRangeLabel = timeRangeMs
    ? `${(timeRangeMs.startMs / 1000).toFixed(2)}s – ${(timeRangeMs.endMs / 1000).toFixed(2)}s`
    : undefined;

  if (!entry) {
    return {
      code,
      kind: 'unavailable',
      title: locale === 'ta-IN' ? 'ஆய்வு தேவைப்படும் பதிவு' : 'Observation needs review',
      whatHappened:
        locale === 'ta-IN'
          ? `குறியீடு "${code}" பதிவு செய்யப்பட்டது; கூடுதல் சரிபார்ப்பு தேவை.`
          : `Event code "${code}" was reported and requires inspection.`,
      whyItMatters:
        locale === 'ta-IN'
          ? 'தெளிவற்ற தகவல்களைத் திறன் யூகிக்காது.'
          : 'Thiran never invents explanations for unrecognized engine codes.',
      nextAction:
        locale === 'ta-IN'
          ? 'காலவரிசையைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.'
          : 'Inspect the timeline segment or try again with clear framing.',
      limitation:
        locale === 'ta-IN'
          ? 'அறியப்படாத குறியீட்டிற்குப் பொதுவான பாதுகாப்பு விளக்கம் காட்டப்படுகிறது.'
          : 'Fallback message shown because this code is not yet mapped.',
      timeRangeLabel,
    };
  }

  return {
    code: entry.code,
    kind: entry.kind,
    title: entry.title[locale],
    whatHappened: entry.whatHappened[locale],
    whyItMatters: entry.whyItMatters[locale],
    nextAction: entry.nextAction[locale],
    limitation: entry.limitation[locale],
    timeRangeLabel,
  };
}

/** Built-in versioned experimental protocols (clearly separated from coach-reviewed protocols). */
export const PROTOCOL_DEFINITIONS: AssessmentProtocol[] = [
  {
    id: 'proto_squat_depth',
    version: '1.2.0-experimental',
    name: { 'en-IN': 'Bodyweight Squat Observation', 'ta-IN': 'ஸ்குவாட் இயக்க மதிப்பீடு' },
    reviewStatus: 'experimental',
    requiredLandmarks: ['left_hip', 'right_hip', 'left_knee', 'right_knee', 'left_ankle', 'right_ankle'],
    phases: [
      { id: 'start', label: { 'en-IN': 'Standing start', 'ta-IN': 'நிற்கும் தொடக்க நிலை' }, description: { 'en-IN': 'Full body visible in standing stance.', 'ta-IN': 'முழு உடலும் நேராகத் தெரியும் நிலை.' } },
      { id: 'descent', label: { 'en-IN': 'Lower & bend knees', 'ta-IN': 'கீழே இறங்குதல்' }, description: { 'en-IN': 'Controlled knee and hip flexion.', 'ta-IN': 'கட்டுப்பாட்டுடன் முழங்கால் வளைவு.' } },
      { id: 'return', label: { 'en-IN': 'Return to stand', 'ta-IN': 'மீண்டும் நிற்கும் நிலை' }, description: { 'en-IN': 'Extend back to starting posture.', 'ta-IN': 'தொடக்க நிலைக்குத் திரும்புதல்.' } },
    ],
    evidenceRequirements: { minVisibility: 0.65, minPresence: 0.65, minFrames: 3, maxGapMs: 250 },
    supportedViews: ['side', 'diagonal-45'],
    limitations: [
      { 'en-IN': 'Experimental 2D heuristic; not a medical or certified biomechanics score.', 'ta-IN': 'சோதனை 2D விதிமுறை; மருத்துவ அல்லது சான்றளிக்கப்பட்ட மதிப்பீடு அல்ல.' },
    ],
    reasonCodes: ['CAMERA_NOT_READY', 'TRACKING_LOST', 'INSUFFICIENT_EVIDENCE', 'SQUAT_DEPTH_NOT_REACHED', 'SESSION_COMPLETE'],
    references: [
      { id: 'ref-mp', title: 'MediaPipe Pose Landmarker', source: 'Google AI Edge', url: 'https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker' },
    ],
  },
  {
    id: 'proto_pushup_form',
    version: '1.2.0-experimental',
    name: { 'en-IN': 'Push-Up Movement Observation', 'ta-IN': 'புஷ்-அப் இயக்க மதிப்பீடு' },
    reviewStatus: 'experimental',
    requiredLandmarks: ['left_shoulder', 'left_elbow', 'left_wrist', 'left_hip', 'left_ankle'],
    phases: [
      { id: 'start', label: { 'en-IN': 'Plank hold', 'ta-IN': 'பிளாங்க் தொடக்க நிலை' }, description: { 'en-IN': 'Arms extended with body line visible.', 'ta-IN': 'கைகள் நீட்டப்பட்டு உடல் நேர்கோட்டில் தெரியும் நிலை.' } },
      { id: 'lower', label: { 'en-IN': 'Controlled lower', 'ta-IN': 'கட்டுப்பாட்டுடன் தாழ்தல்' }, description: { 'en-IN': 'Elbow flexion with stable torso line.', 'ta-IN': 'நேரான உடலுடன் முழங்கை வளைவு.' } },
      { id: 'press', label: { 'en-IN': 'Press up', 'ta-IN': 'மேலே எழுதல்' }, description: { 'en-IN': 'Return to extended plank position.', 'ta-IN': 'மீண்டும் தொடக்க நிலைக்கு வருதல்.' } },
    ],
    evidenceRequirements: { minVisibility: 0.65, minPresence: 0.65, minFrames: 3, maxGapMs: 250 },
    supportedViews: ['side'],
    limitations: [
      { 'en-IN': 'Requires a side view to keep torso and elbow line visible.', 'ta-IN': 'முழங்கை மற்றும் உடல் கோட்டைக் காண பக்கவாட்டுக் காட்சி அவசியம்.' },
    ],
    reasonCodes: ['CAMERA_NOT_READY', 'TRACKING_LOST', 'INSUFFICIENT_EVIDENCE', 'SESSION_COMPLETE'],
    references: [],
  },
  {
    id: 'proto_sprint_drive',
    version: '1.1.0-experimental',
    name: { 'en-IN': 'Running Rhythm & Stride Demo', 'ta-IN': 'ஓட்டத் தாளம் மற்றும் அடி மாதிரி' },
    reviewStatus: 'experimental',
    requiredLandmarks: ['left_hip', 'right_hip', 'left_knee', 'right_knee', 'left_ankle', 'right_ankle'],
    phases: [
      { id: 'left', label: { 'en-IN': 'Left stride phase', 'ta-IN': 'இடது அடி நிலை' }, description: { 'en-IN': 'Alternating knee drive observation.', 'ta-IN': 'மாற்று முழங்கால் உயர்வு பதிவு.' } },
      { id: 'right', label: { 'en-IN': 'Right stride phase', 'ta-IN': 'வலது அடி நிலை' }, description: { 'en-IN': 'Opposite leg recovery observation.', 'ta-IN': 'மறுகால் மீட்பு பதிவு.' } },
    ],
    evidenceRequirements: { minVisibility: 0.6, minPresence: 0.6, minFrames: 2, maxGapMs: 300 },
    supportedViews: ['side', 'diagonal-45'],
    limitations: [
      { 'en-IN': 'Alternating steps are projected 2D observations, not physical speed.', 'ta-IN': 'இவை 2D மாற்று அடிகளே; உண்மையான ஓட்ட வேகம் அல்ல.' },
    ],
    reasonCodes: ['CAMERA_NOT_READY', 'TRACKING_LOST', 'INSUFFICIENT_EVIDENCE', 'SESSION_COMPLETE'],
    references: [],
  },
];

export function validateProtocol(raw: unknown): AssessmentProtocol {
  return AssessmentProtocolSchema.parse(raw);
}

/** Rejects unknown protocol ID/version instead of silently guessing rules. */
export function resolveProtocol(id: string, version?: string): AssessmentProtocol {
  const match = PROTOCOL_DEFINITIONS.find(
    (p) => p.id === id && (version === undefined || p.version === version)
  );
  if (!match) {
    throw new Error(`UNKNOWN_PROTOCOL_VERSION:${id}@${version ?? 'any'}`);
  }
  return validateProtocol(match);
}

/**
 * Ported heuristic from GitHub branch `feature/core-ai-detection` CameraSetupAnalyzer.
 * Provides clear framing guidance without claiming calibrated camera geometry.
 */
export function analyzeCameraFraming(
  landmarks: ReadonlyArray<{ x: number; y: number; visibility?: number }>
): { ready: boolean; quality: number; tips: LocalizedText[] } {
  if (!landmarks || landmarks.length === 0) {
    return {
      ready: false,
      quality: 0,
      tips: [{ 'en-IN': 'No person detected. Step into the camera frame.', 'ta-IN': 'நபர் தெரியவில்லை. கேமரா காட்சிக்குள் வரவும்.' }],
    };
  }
  const visible = landmarks.filter((l) => (l.visibility ?? 1) >= 0.5);
  if (visible.length === 0) {
    return {
      ready: false,
      quality: 0,
      tips: [{ 'en-IN': 'Body landmarks are unclear. Improve lighting.', 'ta-IN': 'உடல் புள்ளிகள் தெளிவில்லை. வெளிச்சத்தை அதிகரிக்கவும்.' }],
    };
  }
  const xs = visible.map((l) => l.x);
  const ys = visible.map((l) => l.y);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const height = maxY - minY;
  const centerX = (Math.min(...xs) + Math.max(...xs)) / 2;
  const tips: LocalizedText[] = [];

  if (centerX < 0.35 || centerX > 0.65) {
    tips.push({ 'en-IN': 'Move toward the center of the camera frame.', 'ta-IN': 'கேமரா காட்சியின் மையத்திற்கு நகரவும்.' });
  }
  if (height < 0.35) {
    tips.push({ 'en-IN': 'Move closer so your body fills more of the frame.', 'ta-IN': 'உடல் நன்றாகத் தெரிய சற்று அருகில் வரவும்.' });
  }
  if (height > 0.95 || minY < 0.02 || maxY > 0.98) {
    tips.push({ 'en-IN': 'Your body looks cropped. Step back slightly.', 'ta-IN': 'உடல் வெட்டப்படுகிறது. சற்று பின்னால் செல்லவும்.' });
  }
  const visRatio = visible.length / landmarks.length;
  const centerScore = Math.max(0, 1 - Math.abs(centerX - 0.5) * 2);
  const frameScore = height < 0.35 || height > 0.95 ? 0.5 : 1;
  const quality = Math.round((visRatio * 0.55 + centerScore * 0.25 + frameScore * 0.2) * 100) / 100;
  return { ready: tips.length === 0 && visRatio >= 0.6, quality, tips };
}
