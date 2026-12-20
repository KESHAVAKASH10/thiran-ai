import type { Member5Locale } from './protocolEngine';

export interface VoiceInfo {
  name: string;
  lang: string;
  localService: boolean;
}

export interface VoiceRequest {
  id: string;
  locale: Member5Locale;
  text: string;
  audioUrl?: string;
  priority: 'normal' | 'important';
  source: 'lesson' | 'assessment' | 'camera' | 'system';
  cooldownMs?: number;
}

export type VoicePlaybackMode = 'idle' | 'recorded-audio' | 'speech-synthesis' | 'transcript-only';

export interface VoiceStatus {
  mode: VoicePlaybackMode;
  speaking: boolean;
  paused: boolean;
  muted: boolean;
  rate: number;
  volume: number;
  locale: Member5Locale | null;
  activeId: string | null;
  transcript: string;
  voicesLoaded: boolean;
  tamilVoiceAvailable: boolean;
  englishVoiceAvailable: boolean;
  notice: string;
}

export interface VoiceEngine {
  initialize(): Promise<void>;
  speak(request: VoiceRequest): Promise<void>;
  pause(): void;
  resume(): void;
  stop(): void;
  replay(): Promise<void>;
  setRate(rate: number): void;
  setVolume(volume: number): void;
  setMuted(muted: boolean): void;
  getAvailableVoices(): VoiceInfo[];
  getStatus(): VoiceStatus;
  subscribe(listener: (status: VoiceStatus) => void): () => void;
  dispose(): void;
}

function selectCompatibleVoice(
  voices: SpeechSynthesisVoice[],
  locale: Member5Locale
): SpeechSynthesisVoice | null {
  const exact = locale.toLowerCase(); // 'ta-in' or 'en-in'
  const prefix = exact.split('-')[0]; // 'ta' or 'en'
  // Strict language matching — NEVER switch Tamil silently to English!
  return (
    voices.find((v) => v.lang.toLowerCase() === exact) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(`${prefix}-`)) ??
    voices.find((v) => v.lang.toLowerCase() === prefix) ??
    null
  );
}

/**
 * Member 5 centralized Thiran Voice Engine.
 * Priority: 1. Recorded audio -> 2. Compatible browser speechSynthesis -> 3. Visible transcript.
 * Never transmits student/camera data to external speech APIs.
 * Never silently falls back to an unrelated language.
 */
export class ThiranVoiceEngine implements VoiceEngine {
  private voices: SpeechSynthesisVoice[] = [];
  private listeners = new Set<(status: VoiceStatus) => void>();
  private lastRequest: VoiceRequest | null = null;
  private recentIds = new Map<string, number>();
  private audioEl: HTMLAudioElement | null = null;
  private activeToken = 0;
  private initialized = false;
  private voicesChangedHandler: (() => void) | null = null;
  private visibilityHandler: (() => void) | null = null;

  private state: VoiceStatus = {
    mode: 'idle',
    speaking: false,
    paused: false,
    muted: false,
    rate: 1,
    volume: 0.9,
    locale: null,
    activeId: null,
    transcript: '',
    voicesLoaded: false,
    tamilVoiceAvailable: false,
    englishVoiceAvailable: false,
    notice: '',
  };

  private emit() {
    const snap = this.getStatus();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  private refreshVoices() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.voices = [];
      this.state.voicesLoaded = true;
      this.state.tamilVoiceAvailable = false;
      this.state.englishVoiceAvailable = false;
      this.emit();
      return;
    }
    try {
      this.voices = window.speechSynthesis.getVoices() ?? [];
    } catch {
      this.voices = [];
    }
    this.state.voicesLoaded = true;
    this.state.tamilVoiceAvailable = Boolean(selectCompatibleVoice(this.voices, 'ta-IN'));
    this.state.englishVoiceAvailable = Boolean(selectCompatibleVoice(this.voices, 'en-IN'));
    this.emit();
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
    this.refreshVoices();

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.voicesChangedHandler = () => this.refreshVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', this.voicesChangedHandler);
    }
    if (typeof document !== 'undefined') {
      this.visibilityHandler = () => {
        if (document.hidden && this.state.speaking) {
          this.pause();
        }
      };
      document.addEventListener('visibilitychange', this.visibilityHandler);
    }
  }

  getAvailableVoices(): VoiceInfo[] {
    return this.voices.map((v) => ({
      name: v.name,
      lang: v.lang,
      localService: Boolean(v.localService),
    }));
  }

  getStatus(): VoiceStatus {
    return { ...this.state };
  }

  subscribe(listener: (status: VoiceStatus) => void): () => void {
    this.listeners.add(listener);
    listener(this.getStatus());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private tryPlayRecordedAudio(url: string, token: number): Promise<boolean> {
    if (typeof Audio === 'undefined') return Promise.resolve(false);
    return new Promise((resolve) => {
      const audio = new Audio(url);
      audio.volume = this.state.volume;
      audio.playbackRate = this.state.rate;
      this.audioEl = audio;

      const finish = (ok: boolean) => {
        if (this.audioEl === audio) {
          audio.onended = null;
          audio.onerror = null;
        }
        resolve(ok);
      };

      audio.onended = () => {
        if (token === this.activeToken) {
          this.state.speaking = false;
          this.state.paused = false;
          this.state.mode = 'idle';
          this.emit();
        }
      };
      audio.onerror = () => finish(false);

      audio
        .play()
        .then(() => {
          if (token !== this.activeToken) {
            audio.pause();
            finish(false);
            return;
          }
          finish(true);
        })
        .catch(() => finish(false));
    });
  }

  async speak(request: VoiceRequest): Promise<void> {
    await this.initialize();

    const now = Date.now();
    const cooldown = request.cooldownMs ?? (request.source === 'assessment' ? 2500 : 0);
    const lastSeen = this.recentIds.get(request.id);
    if (cooldown > 0 && lastSeen !== undefined && now - lastSeen < cooldown) {
      return; // deduplicate repeated frame/event announcements
    }
    this.recentIds.set(request.id, now);
    if (this.recentIds.size > 128) {
      const oldestKey = this.recentIds.keys().next().value;
      if (oldestKey) this.recentIds.delete(oldestKey);
    }

    // Cancel any currently playing narration immediately (prevents overlapping audio)
    this.stop();
    const token = ++this.activeToken;
    this.lastRequest = request;
    this.state.activeId = request.id;
    this.state.locale = request.locale;
    this.state.transcript = request.text;
    this.state.paused = false;

    if (this.state.muted) {
      this.state.mode = 'transcript-only';
      this.state.speaking = false;
      this.state.notice =
        request.locale === 'ta-IN'
          ? 'ஒலி நிறுத்தப்பட்டுள்ளது — உரை மட்டும் காட்டப்படுகிறது.'
          : 'Audio muted — showing visible transcript.';
      this.emit();
      return;
    }

    // 1. Try recorded studio audio in selected language
    if (request.audioUrl) {
      const played = await this.tryPlayRecordedAudio(request.audioUrl, token);
      if (token !== this.activeToken) return;
      if (played) {
        this.state.mode = 'recorded-audio';
        this.state.speaking = true;
        this.state.notice = '';
        this.emit();
        return;
      }
      // Audio failed to load — fall through cleanly to speech synthesis or transcript
    }

    // 2. Try compatible browser speech synthesis (NEVER silently switch language!)
    const hasSynth = typeof window !== 'undefined' && 'speechSynthesis' in window;
    if (hasSynth) {
      if (this.voices.length === 0) {
        this.refreshVoices();
      }
      const compatible = selectCompatibleVoice(this.voices, request.locale);
      if (compatible) {
        try {
          window.speechSynthesis.resume?.();
          const utterance = new SpeechSynthesisUtterance(request.text);
          utterance.voice = compatible;
          utterance.lang = request.locale;
          utterance.rate = this.state.rate;
          utterance.volume = this.state.volume;
          utterance.onend = () => {
            if (token === this.activeToken) {
              this.state.speaking = false;
              this.state.paused = false;
              this.state.mode = 'idle';
              this.emit();
            }
          };
          utterance.onerror = () => {
            if (token === this.activeToken) {
              this.state.speaking = false;
              this.state.mode = 'transcript-only';
              this.state.notice =
                request.locale === 'ta-IN'
                  ? 'தமிழ் குரல் இயக்க முடியவில்லை — உரை காட்டப்படுகிறது.'
                  : 'Speech playback unavailable — showing visible transcript.';
              this.emit();
            }
          };
          this.state.mode = 'speech-synthesis';
          this.state.speaking = true;
          this.state.notice = request.audioUrl
            ? request.locale === 'ta-IN'
              ? 'ஒலிப்பதிவு கிடைக்கவில்லை; உலாவி குரல் பயன்படுத்தப்படுகிறது.'
              : 'Recorded audio unavailable; using browser speech synthesis.'
            : '';
          this.emit();
          window.speechSynthesis.speak(utterance);
          return;
        } catch {
          // Fall through cleanly to visible transcript
        }
      }
    }

    // 3. Fallback cleanly to visible transcript without switching languages
    this.state.mode = 'transcript-only';
    this.state.speaking = false;
    this.state.notice =
      request.locale === 'ta-IN'
        ? 'இந்தச் சாதனத்தில் தமிழ் குரல் இல்லை. தமிழ் உரையைக் கீழே படிக்கலாம்.'
        : 'Compatible English voice unavailable on this browser. Showing transcript below.';
    this.emit();
  }

  pause(): void {
    if (this.audioEl && !this.audioEl.paused) {
      this.audioEl.pause();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.pause?.();
      } catch {
        // ignore
      }
    }
    if (this.state.speaking) {
      this.state.paused = true;
      this.emit();
    }
  }

  resume(): void {
    if (this.audioEl && this.audioEl.paused && this.state.mode === 'recorded-audio') {
      this.audioEl.play().catch(() => {});
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.resume?.();
      } catch {
        // ignore
      }
    }
    if (this.state.paused) {
      this.state.paused = false;
      this.emit();
    }
  }

  stop(): void {
    this.activeToken++;
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
      this.audioEl = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel?.();
      } catch {
        // ignore
      }
    }
    if (this.state.speaking || this.state.paused || this.state.mode !== 'idle') {
      this.state.speaking = false;
      this.state.paused = false;
      this.state.mode = 'idle';
      this.emit();
    }
  }

  async replay(): Promise<void> {
    if (!this.lastRequest) return;
    await this.speak({ ...this.lastRequest, cooldownMs: 0 });
  }

  setRate(rate: number): void {
    this.state.rate = Math.max(0.6, Math.min(1.6, rate));
    if (this.audioEl) this.audioEl.playbackRate = this.state.rate;
    this.emit();
  }

  setVolume(volume: number): void {
    this.state.volume = Math.max(0, Math.min(1, volume));
    if (this.audioEl) this.audioEl.volume = this.state.volume;
    this.emit();
  }

  setMuted(muted: boolean): void {
    this.state.muted = muted;
    if (muted) this.stop();
    this.emit();
  }

  dispose(): void {
    this.stop();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && this.voicesChangedHandler) {
      window.speechSynthesis.removeEventListener?.('voiceschanged', this.voicesChangedHandler);
    }
    if (typeof document !== 'undefined' && this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
    }
    this.voicesChangedHandler = null;
    this.visibilityHandler = null;
    this.initialized = false;
    this.listeners.clear();
  }
}

export const thiranVoice = new ThiranVoiceEngine();
