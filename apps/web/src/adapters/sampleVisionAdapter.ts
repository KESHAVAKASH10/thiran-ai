import type {
  AssessmentState,
  ReadinessReasonCode,
  StartSessionOptions,
  VisionEngineAdapter,
  VisionEngineCapabilities,
  VisionEngineEvent,
} from '@thiran/contracts';
import { createSampleReceipt, getFramesForProtocol, SAMPLE_SPRINT_FRAMES } from './sampleData';

export class SampleVisionAdapter implements VisionEngineAdapter {
  readonly id = 'member2-sample-adapter';

  private listeners = new Set<(event: VisionEngineEvent) => void>();
  private timerId: number | null = null;
  private currentState: AssessmentState = 'idle';
  private frameIndex = 0;
  private activeOptions: StartSessionOptions | null = null;
  private reasonCodes: ReadinessReasonCode[] = ['READY_OK'];

  getCapabilities(): VisionEngineCapabilities {
    return {
      mode: 'sample',
      available: true,
      supportsAutoPilot: true,
      supportsLowPowerMode: true,
      connectionStatus: 'sample_only',
      statusNoteKey: 'assess.adapterStatusSample',
    };
  }

  async checkReadiness(): Promise<{ ready: boolean; reasonCodes: ReadinessReasonCode[] }> {
    this.emit({
      state: 'checking_setup',
      reasonCodes: ['HOLD_START_POSE'],
      elapsedMs: 0,
      progressPercent: 0,
    });
    await new Promise((r) => window.setTimeout(r, 250));
    this.currentState = 'ready';
    this.reasonCodes = ['READY_OK'];
    const frames = getFramesForProtocol(this.activeOptions?.protocolId ?? 'proto_sprint_drive');
    this.emit({
      state: 'ready',
      reasonCodes: ['READY_OK'],
      currentFrame: frames[0],
      elapsedMs: 0,
      progressPercent: 0,
    });
    return { ready: true, reasonCodes: ['READY_OK'] };
  }

  async startSession(options: StartSessionOptions): Promise<void> {
    this.stopTimer();
    this.activeOptions = options;
    this.frameIndex = 0;
    this.currentState = 'active';
    this.reasonCodes = options.lowPowerMode ? ['READY_OK', 'LOW_POWER_SUGGESTED'] : ['READY_OK'];
    this.runLoop();
  }

  pauseSession(reasonCode: ReadinessReasonCode = 'PARTIAL_OCCLUSION'): void {
    if (this.currentState !== 'active') return;
    this.stopTimer();
    this.currentState = 'interrupted';
    this.reasonCodes = [reasonCode];
    const frames = getFramesForProtocol(this.activeOptions?.protocolId ?? 'proto_sprint_drive');
    const frame = frames[this.frameIndex] ?? frames[0];
    this.emit({
      state: 'interrupted',
      reasonCodes: this.reasonCodes,
      currentFrame: frame,
      elapsedMs: frame.timestampMs,
      progressPercent: Math.round((this.frameIndex / (frames.length - 1)) * 100),
    });
  }

  async markReadyToResume(): Promise<boolean> {
    const frames = getFramesForProtocol(this.activeOptions?.protocolId ?? 'proto_sprint_drive');
    this.emit({
      state: 'checking_setup',
      reasonCodes: ['HOLD_START_POSE'],
      currentFrame: frames[this.frameIndex] ?? frames[0],
      elapsedMs: frames[this.frameIndex]?.timestampMs ?? 0,
      progressPercent: Math.round((this.frameIndex / (frames.length - 1)) * 100),
    });
    await new Promise((r) => window.setTimeout(r, 250));
    this.currentState = 'ready_to_resume';
    this.reasonCodes = ['READY_OK'];
    const frame = frames[this.frameIndex] ?? frames[0];
    this.emit({
      state: 'ready_to_resume',
      reasonCodes: ['READY_OK'],
      currentFrame: frame,
      elapsedMs: frame.timestampMs,
      progressPercent: Math.round((this.frameIndex / (frames.length - 1)) * 100),
    });
    return true;
  }

  async resumeSession(): Promise<void> {
    if (this.currentState !== 'ready_to_resume') return;
    this.currentState = 'active';
    this.reasonCodes = ['READY_OK'];
    this.runLoop();
  }

  stopSession(): void {
    this.stopTimer();
    const sportId = this.activeOptions?.sportId ?? 'sprint';
    const protocolId = this.activeOptions?.protocolId ?? 'proto_sprint_drive';

    const frames = getFramesForProtocol(protocolId);
    if (this.frameIndex >= 8) {
      this.currentState = 'complete';
      const receipt = createSampleReceipt(sportId, protocolId);
      this.emit({
        state: 'complete',
        reasonCodes: ['READY_OK'],
        currentFrame: frames[frames.length - 1],
        elapsedMs: receipt.durationMs,
        progressPercent: 100,
        receipt,
      });
    } else {
      this.simulateInsufficientEvidence();
    }
  }

  simulateInsufficientEvidence(): void {
    this.stopTimer();
    this.currentState = 'insufficient_evidence';
    const receipt = createSampleReceipt(
      this.activeOptions?.sportId ?? 'sprint',
      this.activeOptions?.protocolId ?? 'proto_sprint_drive'
    );
    receipt.qualityTier = 'insufficient';
    receipt.readinessScore = 41;
    receipt.framesAnalyzed = Math.max(3, this.frameIndex);
    receipt.reasonCodes = ['PARTIAL_OCCLUSION', 'MOVE_INTO_FRAME'];
    this.emit({
      state: 'insufficient_evidence',
      reasonCodes: ['PARTIAL_OCCLUSION', 'MOVE_INTO_FRAME'],
      currentFrame: SAMPLE_SPRINT_FRAMES[this.frameIndex] ?? SAMPLE_SPRINT_FRAMES[0],
      elapsedMs: 700,
      progressPercent: 25,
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
    this.listeners.clear();
  }

  private runLoop(): void {
    this.stopTimer();
    const stepMs = this.activeOptions?.lowPowerMode ? 210 : 140;
    const frames = getFramesForProtocol(this.activeOptions?.protocolId ?? 'proto_sprint_drive');
    this.timerId = window.setInterval(() => {
      const frame = frames[this.frameIndex];
      if (!frame) {
        this.stopSession();
        return;
      }
      const progressPercent = Math.round((this.frameIndex / (frames.length - 1)) * 100);
      this.emit({
        state: 'active',
        reasonCodes: this.reasonCodes,
        currentFrame: frame,
        elapsedMs: frame.timestampMs,
        progressPercent,
      });
      this.frameIndex += 1;
      if (this.frameIndex >= frames.length) {
        this.stopSession();
      }
    }, stepMs);
  }

  private stopTimer(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private emit(event: VisionEngineEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }
}
