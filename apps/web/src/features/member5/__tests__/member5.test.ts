import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
  PROTOCOL_DEFINITIONS,
  analyzeCameraFraming,
  explainReasonCode,
  resolveProtocol,
  validateProtocol,
} from '../protocolEngine';
import { ThiranVoiceEngine } from '../voiceEngine';
import { validateLesson } from '../lessonSchema';
import { SAMPLE_LESSONS } from '../sampleLessons';
import {
  THIRAN_SKILL_GRAPH,
  getRelatedNodes,
  searchSkillGraph,
  validateSkillGraph,
} from '../skillGraph';
import {
  canCoachAccessEvidence,
  clearLearningState,
  getOfflineLessonManifest,
  getRecommendedLessons,
  loadLearningState,
  markLessonCompleted,
  markLessonStep,
  recordCheckAttempt,
} from '../learningIntelligence';

describe('Member 5 — Thiran Protocol & Feedback Intelligence', () => {
  it('validates all built-in experimental protocols with Zod', () => {
    expect(PROTOCOL_DEFINITIONS.length).toBeGreaterThanOrEqual(3);
    for (const proto of PROTOCOL_DEFINITIONS) {
      expect(validateProtocol(proto).reviewStatus).toBe('experimental');
    }
  });

  it('rejects unknown protocol version instead of guessing rules', () => {
    expect(() => resolveProtocol('proto_squat_depth', '9.9.9')).toThrow(/UNKNOWN_PROTOCOL_VERSION/);
    expect(() => resolveProtocol('nonexistent')).toThrow(/UNKNOWN_PROTOCOL_VERSION/);
  });

  it('translates reason codes in English & Tamil and distinguishes unavailable vs incomplete', () => {
    const lostTa = explainReasonCode('TRACKING_LOST', 'ta-IN', { startMs: 8420, endMs: 9130 });
    expect(lostTa.kind).toBe('unavailable');
    expect(lostTa.timeRangeLabel).toBe('8.42s – 9.13s');
    expect(lostTa.title).toContain('கண்காணிப்பு');

    const squatEn = explainReasonCode('SQUAT_DEPTH_NOT_REACHED', 'en-IN');
    expect(squatEn.kind).toBe('incomplete');

    const unknown = explainReasonCode('FUTURE_CODE_99', 'en-IN');
    expect(unknown.title).toBe('Observation needs review');
  });

  it('runs ported CameraSetupAnalyzer framing checks cleanly', () => {
    expect(analyzeCameraFraming([]).ready).toBe(false);
    const centered = [
      { x: 0.48, y: 0.2, visibility: 0.9 },
      { x: 0.52, y: 0.85, visibility: 0.9 },
    ];
    expect(analyzeCameraFraming(centered).ready).toBe(true);
    const cropped = [
      { x: 0.5, y: 0.01, visibility: 0.9 },
      { x: 0.5, y: 0.99, visibility: 0.9 },
    ];
    expect(analyzeCameraFraming(cropped).ready).toBe(false);
  });
});

describe('Member 5 — Thiran Voice Engine & Fallbacks', () => {
  const originalSynth = window.speechSynthesis;
  const originalAudio = globalThis.Audio;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    Object.defineProperty(window, 'speechSynthesis', {
      value: originalSynth,
      configurable: true,
      writable: true,
    });
    globalThis.Audio = originalAudio;
  });

  it('falls back to Tamil transcript without switching to English when Tamil voice is unavailable', async () => {
    const speakMock = vi.fn();
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [{ name: 'English US', lang: 'en-US', localService: true }],
        speak: speakMock,
        cancel: vi.fn(),
        pause: vi.fn(),
        resume: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
      configurable: true,
      writable: true,
    });

    const engine = new ThiranVoiceEngine();
    await engine.speak({
      id: 'ta-fallback-1',
      locale: 'ta-IN',
      text: 'வணக்கம் திறன்',
      priority: 'normal',
      source: 'lesson',
    });

    expect(speakMock).not.toHaveBeenCalled();
    expect(engine.getStatus().mode).toBe('transcript-only');
    expect(engine.getStatus().transcript).toBe('வணக்கம் திறன்');
    engine.dispose();
  });

  it('falls back to transcript when English voice is also unavailable', async () => {
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [],
        speak: vi.fn(),
        cancel: vi.fn(),
        pause: vi.fn(),
        resume: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
      configurable: true,
      writable: true,
    });

    const engine = new ThiranVoiceEngine();
    await engine.speak({
      id: 'en-none',
      locale: 'en-IN',
      text: 'No voice test',
      priority: 'normal',
      source: 'lesson',
    });
    expect(engine.getStatus().mode).toBe('transcript-only');
    engine.dispose();
  });

  it('falls back to speech synthesis when recorded audio fails to load and deduplicates repeated events', async () => {
    const speakMock = vi.fn();
    const cancelMock = vi.fn();
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [{ name: 'India EN', lang: 'en-IN', localService: true }],
        speak: speakMock,
        cancel: cancelMock,
        pause: vi.fn(),
        resume: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
      configurable: true,
      writable: true,
    });
    globalThis.Audio = class {
      volume = 1;
      playbackRate = 1;
      paused = true;
      currentTime = 0;
      onended = null;
      onerror = null;
      play() {
        return Promise.reject(new Error('404 missing studio audio'));
      }
      pause() {}
    } as unknown as typeof Audio;

    const origUtterance = globalThis.SpeechSynthesisUtterance;
    globalThis.SpeechSynthesisUtterance = class {
      text: string;
      lang = '';
      rate = 1;
      volume = 1;
      voice: SpeechSynthesisVoice | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    } as unknown as typeof SpeechSynthesisUtterance;

    try {
      const engine = new ThiranVoiceEngine();
      await engine.speak({
        id: 'evt-track-lost',
        locale: 'en-IN',
        text: 'Tracking paused',
        audioUrl: '/missing-audio.mp3',
        priority: 'important',
        source: 'assessment',
        cooldownMs: 3000,
      });
      expect(engine.getStatus().mode).toBe('speech-synthesis');
      expect(speakMock).toHaveBeenCalledTimes(1);

      // Duplicate within cooldown is suppressed (no overlapping speech!)
      await engine.speak({
        id: 'evt-track-lost',
        locale: 'en-IN',
        text: 'Tracking paused',
        priority: 'important',
        source: 'assessment',
        cooldownMs: 3000,
      });
      expect(speakMock).toHaveBeenCalledTimes(1);

      engine.stop();
      expect(cancelMock).toHaveBeenCalled();
      engine.dispose();
    } finally {
      globalThis.SpeechSynthesisUtterance = origUtterance;
    }
  });
});

describe('Member 5 — 12 Sample Lessons, SkillGraph, Learning & Authorization', () => {
  beforeEach(() => {
    clearLearningState();
  });

  it('ships 12 Zod-validated bilingual lessons with 24 knowledge checks and studio-pending flag', () => {
    expect(SAMPLE_LESSONS).toHaveLength(12);
    const questionCount = SAMPLE_LESSONS.reduce(
      (sum, l) => sum + l.steps.filter((s) => Boolean(s.knowledgeCheck)).length,
      0
    );
    expect(questionCount).toBe(24);
    for (const l of SAMPLE_LESSONS) {
      expect(l.reviewStatus).toBe('sample');
      expect(l.audioStatus).toBe('studio-pending');
      expect(l.offlineAvailable).toBe(true);
    }
    expect(() => validateLesson({ id: 'bad' })).toThrow();
  });

  it('validates SkillGraph (10 sports, 12 concepts, 30+ links) and supports EN/TA search', () => {
    expect(THIRAN_SKILL_GRAPH.nodes.filter((n) => n.type === 'sport')).toHaveLength(10);
    expect(THIRAN_SKILL_GRAPH.nodes.filter((n) => n.type === 'concept')).toHaveLength(12);
    expect(THIRAN_SKILL_GRAPH.edges.length).toBeGreaterThanOrEqual(30);
    expect(searchSkillGraph('கபடி', 'ta-IN').some((n) => n.id === 'sport:kabaddi')).toBe(true);
    expect(getRelatedNodes('sport:kabaddi').length).toBeGreaterThan(0);
    expect(() =>
      validateSkillGraph({
        version: '1.0.0',
        nodes: THIRAN_SKILL_GRAPH.nodes,
        edges: [{ sourceId: 'missing', targetId: 'sport:kabaddi', relationship: 'uses' }],
      })
    ).toThrow(/DANGLING_GRAPH_EDGE/);
  });

  it('persists lesson progress across reload, explains recommendations, and clears guest data', () => {
    let state = loadLearningState();
    state = markLessonStep(state, 'L002', 2);
    state = recordCheckAttempt(state, {
      lessonId: 'L003',
      questionId: 'L003-q1',
      selectedOptionId: 'b',
      correct: false,
    });
    state = markLessonCompleted(state, 'L001');

    const reloaded = loadLearningState();
    expect(reloaded.completedLessonIds).toContain('L001');
    expect(reloaded.stepProgress['L002']).toBe(2);

    const recs = getRecommendedLessons(reloaded);
    expect(recs.some((r) => r.kind === 'revise' && r.lessonId === 'L003')).toBe(true);
    expect(recs[0].reason['en-IN'].length).toBeGreaterThan(10);

    const manifest = getOfflineLessonManifest();
    expect(manifest.offlineTextReady).toBe(true);

    const cleared = clearLearningState();
    expect(cleared.completedLessonIds).toHaveLength(0);
  });

  it('denies unauthorized coach access and requires guardian approval for minors', () => {
    expect(
      canCoachAccessEvidence({
        role: 'coach',
        explicitConsentGranted: false,
        isMinor: true,
        guardianApproved: false,
      }).allowed
    ).toBe(false);

    expect(
      canCoachAccessEvidence({
        role: 'coach',
        explicitConsentGranted: true,
        isMinor: true,
        guardianApproved: false,
      }).allowed
    ).toBe(false);

    expect(
      canCoachAccessEvidence({
        role: 'coach',
        explicitConsentGranted: true,
        isMinor: true,
        guardianApproved: true,
      }).allowed
    ).toBe(true);
  });
});
