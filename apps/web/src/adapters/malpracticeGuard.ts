import type { LanguageCode } from '@thiran/contracts';

/**
 * Thiran AI — MediaPipe Electronic Device & Malpractice Guard Engine
 *
 * Uses @mediapipe/tasks-vision ObjectDetector (EfficientDet-Lite0) to detect:
 *  - Mobile phones ('cell phone') — including phones held up playing a video of a person
 *  - Laptops / monitors / TVs ('laptop', 'tv') — screen replay spoofing
 *  - Supporting electronic devices ('remote', 'keyboard', 'mouse', 'tablet')
 *  - Multiple people ('person' count > 1)
 *
 * Pure detection evaluation lives separately from MediaPipe runtime loading so unit
 * tests verify exact violation & anti-flicker rules without requiring a live camera.
 */

export const PROHIBITED_ELECTRONIC_DEVICES = new Map<
  string,
  { labelEn: string; labelTa: string; severity: 'high' | 'medium' }
>([
  ['cell phone', { labelEn: 'Mobile phone', labelTa: 'கைபேசி (மொபைல் போன்)', severity: 'high' }],
  ['mobile phone', { labelEn: 'Mobile phone', labelTa: 'கைபேசி (மொபைல் போன்)', severity: 'high' }],
  ['telephone', { labelEn: 'Phone / electronic device', labelTa: 'தொலைபேசி / மின்னணு சாதனம்', severity: 'high' }],
  ['tablet', { labelEn: 'Tablet / screen device', labelTa: 'டேப்லெட் / திரை சாதனம்', severity: 'high' }],
  ['laptop', { labelEn: 'Laptop / computer screen', labelTa: 'மடிக்கணினி (லேப்டாப்)', severity: 'high' }],
  ['tv', { labelEn: 'TV / monitor screen', labelTa: 'தொலைக்காட்சி / திரை', severity: 'high' }],
  ['remote', { labelEn: 'Remote / electronic controller', labelTa: 'ரிமோட் / மின்னணு சாதனம்', severity: 'medium' }],
  ['keyboard', { labelEn: 'Keyboard / external device', labelTa: 'விசைப்பலகை / வெளிப்புற சாதனம்', severity: 'medium' }],
  ['mouse', { labelEn: 'Computer mouse / device', labelTa: 'கணினி மவுஸ் / சாதனம்', severity: 'medium' }],
]);

export type MalpracticeCode =
  | 'ELECTRONIC_DEVICE_DETECTED'
  | 'SCREEN_SPOOF_SUSPECTED'
  | 'MULTIPLE_PERSONS_DETECTED';

export interface GuardDetection {
  categoryName: string;
  score: number;
  bbox?: { originX: number; originY: number; width: number; height: number };
}

export interface MalpracticeViolation {
  code: MalpracticeCode;
  deviceCategory: string;
  deviceLabelEn: string;
  deviceLabelTa: string;
  confidence: number;
  personCount: number;
  messageEn: string;
  messageTa: string;
  timestampMs: number;
}

export interface GuardEvaluationOptions {
  deviceMinScore?: number;
  personMinScore?: number;
  maxPersons?: number;
}

export interface GuardEvaluationResult {
  clean: boolean;
  personCount: number;
  prohibitedHits: Array<{
    categoryName: string;
    labelEn: string;
    labelTa: string;
    score: number;
  }>;
  violation: MalpracticeViolation | null;
}

/**
 * Pure rule evaluator: checks one frame's MediaPipe ObjectDetector results against
 * anti-malpractice rules (no phones, no laptops/TVs, no screen-showing-person, max 1 person).
 */
export function evaluateMalpracticeDetections(
  detections: GuardDetection[],
  options: GuardEvaluationOptions = {},
  nowMs = Date.now()
): GuardEvaluationResult {
  const deviceMinScore = options.deviceMinScore ?? 0.4;
  const personMinScore = options.personMinScore ?? 0.5;
  const maxPersons = options.maxPersons ?? 1;

  let personCount = 0;
  const prohibitedHits: GuardEvaluationResult['prohibitedHits'] = [];

  for (const det of detections) {
    const category = det.categoryName.trim().toLowerCase();
    const score = Number.isFinite(det.score) ? det.score : 0;

    if (category === 'person' && score >= personMinScore) {
      personCount += 1;
      continue;
    }

    const mapped = PROHIBITED_ELECTRONIC_DEVICES.get(category);
    if (mapped && score >= deviceMinScore) {
      prohibitedHits.push({
        categoryName: category,
        labelEn: mapped.labelEn,
        labelTa: mapped.labelTa,
        score,
      });
    }
  }

  prohibitedHits.sort((a, b) => b.score - a.score);

  if (prohibitedHits.length > 0) {
    const top = prohibitedHits[0];
    const pct = Math.round(top.score * 100);
    const isScreenSpoof =
      personCount >= 1 &&
      (top.categoryName === 'cell phone' ||
        top.categoryName === 'mobile phone' ||
        top.categoryName === 'laptop' ||
        top.categoryName === 'tv' ||
        top.categoryName === 'tablet');

    return {
      clean: false,
      personCount,
      prohibitedHits,
      violation: {
        code: isScreenSpoof ? 'SCREEN_SPOOF_SUSPECTED' : 'ELECTRONIC_DEVICE_DETECTED',
        deviceCategory: top.categoryName,
        deviceLabelEn: top.labelEn,
        deviceLabelTa: top.labelTa,
        confidence: top.score,
        personCount,
        messageEn: isScreenSpoof
          ? `Malpractice detected! ${top.labelEn} detected in camera frame (${pct}% confidence) while a person is shown. Test stopped.`
          : `Malpractice detected! ${top.labelEn} detected in camera frame (${pct}% confidence). Test stopped.`,
        messageTa: isScreenSpoof
          ? `விதிமீறல் கண்டறியப்பட்டது! கேமரா சட்டத்தில் ${top.labelTa} (${pct}%) கண்டறியப்பட்டது. சோதனை நிறுத்தப்பட்டது.`
          : `விதிமீறல் கண்டறியப்பட்டது! கேமரா சட்டத்தில் ${top.labelTa} (${pct}%) கண்டறியப்பட்டது. சோதனை நிறுத்தப்பட்டது.`,
        timestampMs: nowMs,
      },
    };
  }

  if (personCount > maxPersons) {
    return {
      clean: false,
      personCount,
      prohibitedHits,
      violation: {
        code: 'MULTIPLE_PERSONS_DETECTED',
        deviceCategory: 'person',
        deviceLabelEn: `${personCount} people in frame`,
        deviceLabelTa: `${personCount} நபர்கள்`,
        confidence: 1,
        personCount,
        messageEn: `Malpractice detected! ${personCount} people detected in camera frame. Only 1 athlete is allowed. Test stopped.`,
        messageTa: `விதிமீறல் கண்டறியப்பட்டது! ${personCount} நபர்கள் கண்டறியப்பட்டனர். ஒருவர் மட்டுமே அனுமதி. சோதனை நிறுத்தப்பட்டது.`,
        timestampMs: nowMs,
      },
    };
  }

  return { clean: true, personCount, prohibitedHits, violation: null };
}

/**
 * Requires consecutive violation frames before stopping the test so a single blurry
 * frame never causes a false positive.
 */
export class MalpracticeConfirmationTracker {
  private streak = 0;
  private lastCode: MalpracticeCode | null = null;
  constructor(private readonly requiredConsecutiveHits = 2) {}

  reset(): void {
    this.streak = 0;
    this.lastCode = null;
  }

  update(result: GuardEvaluationResult): MalpracticeViolation | null {
    if (result.clean || !result.violation) {
      this.streak = 0;
      this.lastCode = null;
      return null;
    }

    if (this.lastCode === result.violation.code) {
      this.streak += 1;
    } else {
      this.lastCode = result.violation.code;
      this.streak = 1;
    }

    if (this.streak >= this.requiredConsecutiveHits) {
      return result.violation;
    }
    return null;
  }

  get currentStreak(): number {
    return this.streak;
  }
}

export function getMalpracticeAlertText(
  violation: MalpracticeViolation,
  language: LanguageCode
): string {
  return language === 'ta' ? violation.messageTa : violation.messageEn;
}

export type MalpracticeGuardStatus = 'idle' | 'loading' | 'active' | 'unavailable';

const LOCAL_MODEL_URL = '/models/efficientdet_lite0.tflite';
const CDN_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite';
const LOCAL_WASM_URL = '/wasm';
const CDN_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/wasm';

interface ObjectDetectorLike {
  detectForVideo(video: HTMLVideoElement, timestampMs: number): {
    detections?: Array<{
      categories?: Array<{ categoryName?: string; score?: number }>;
      boundingBox?: { originX: number; originY: number; width: number; height: number };
    }>;
  };
  close(): void;
}

export interface MalpracticeGuardCallbacks {
  onStatus?: (status: MalpracticeGuardStatus, detail?: string) => void;
  onViolation: (violation: MalpracticeViolation) => void;
  onScan?: (result: GuardEvaluationResult) => void;
}

/**
 * Runtime MediaPipe ObjectDetector wrapper.
 * Lazily loads WASM + EfficientDet-Lite0 only when live camera assessment starts.
 */
export class MediaPipeMalpracticeGuard {
  private detector: ObjectDetectorLike | null = null;
  private status: MalpracticeGuardStatus = 'idle';
  private timerId: number | null = null;
  private lastTimestamp = -1;
  private tracker = new MalpracticeConfirmationTracker(2);
  private triggered = false;
  private disposed = false;

  async initialize(onStatus?: MalpracticeGuardCallbacks['onStatus']): Promise<MalpracticeGuardStatus> {
    if (this.disposed) return 'idle';
    if (this.detector) {
      this.status = 'active';
      onStatus?.('active', 'MediaPipe Device Guard active');
      return 'active';
    }

    this.status = 'loading';
    onStatus?.('loading', 'Loading MediaPipe phone & device detector…');

    try {
      const vision = await import('@mediapipe/tasks-vision');
      const { FilesetResolver, ObjectDetector } = vision;

      let fileset;
      try {
        fileset = await FilesetResolver.forVisionTasks(LOCAL_WASM_URL);
      } catch {
        fileset = await FilesetResolver.forVisionTasks(CDN_WASM_URL);
      }

      const modelCandidates = [LOCAL_MODEL_URL, CDN_MODEL_URL];
      let created: ObjectDetectorLike | null = null;
      let lastErr: unknown = null;

      for (const modelAssetPath of modelCandidates) {
        try {
          created = (await ObjectDetector.createFromOptions(fileset, {
            baseOptions: { modelAssetPath },
            runningMode: 'VIDEO',
            scoreThreshold: 0.35,
            maxResults: 10,
          })) as unknown as ObjectDetectorLike;
          break;
        } catch (err) {
          lastErr = err;
        }
      }

      if (!created) {
        throw lastErr ?? new Error('Could not initialize ObjectDetector model.');
      }

      if (this.disposed) {
        created.close();
        return 'idle';
      }

      this.detector = created;
      this.status = 'active';
      onStatus?.('active', 'MediaPipe Device Guard active');
      return 'active';
    } catch (err) {
      this.status = 'unavailable';
      const msg = err instanceof Error ? err.message : 'Device detector unavailable';
      onStatus?.('unavailable', `Device guard offline: ${msg}`);
      return 'unavailable';
    }
  }

  start(
    video: HTMLVideoElement,
    callbacks: MalpracticeGuardCallbacks,
    intervalMs = 750
  ): void {
    this.stopMonitoring();
    this.tracker.reset();
    this.triggered = false;

    void this.initialize(callbacks.onStatus).then((st) => {
      if (st !== 'active' || this.disposed || !this.detector) return;
      this.timerId = window.setInterval(() => {
        if (this.disposed || this.triggered || !this.detector) return;
        if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) return;

        const now = performance.now();
        const ts = now > this.lastTimestamp ? now : this.lastTimestamp + 1;
        this.lastTimestamp = ts;

        try {
          const out = this.detector.detectForVideo(video, ts);
          const mapped: GuardDetection[] = [];
          for (const d of out.detections ?? []) {
            const cat = d.categories?.[0];
            if (!cat?.categoryName) continue;
            mapped.push({
              categoryName: cat.categoryName,
              score: cat.score ?? 0,
              bbox: d.boundingBox,
            });
          }

          const evalRes = evaluateMalpracticeDetections(mapped);
          callbacks.onScan?.(evalRes);

          const confirmed = this.tracker.update(evalRes);
          if (confirmed && !this.triggered) {
            this.triggered = true;
            this.stopMonitoring();
            callbacks.onViolation(confirmed);
          }
        } catch {
          // Skip transient frame errors without crashing live assessment
        }
      }, intervalMs);
    });
  }

  resetViolation(): void {
    this.tracker.reset();
    this.triggered = false;
  }

  getStatus(): MalpracticeGuardStatus {
    return this.status;
  }

  stopMonitoring(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  dispose(): void {
    this.disposed = true;
    this.stopMonitoring();
    try {
      this.detector?.close();
    } catch {
      // ignore close errors
    }
    this.detector = null;
    this.status = 'idle';
  }
}
