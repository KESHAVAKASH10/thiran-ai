import { SAMPLE_LESSONS } from './sampleLessons';
import type { LocalizedText, Member5Locale } from './protocolEngine';

export interface KnowledgeCheckAttempt {
  lessonId: string;
  questionId: string;
  selectedOptionId: string;
  correct: boolean;
  attemptedAt: string;
}

export interface LearningProgressState {
  version: 1;
  lastLessonId: string | null;
  completedLessonIds: string[];
  stepProgress: Record<string, number>; // lessonId -> furthest step index
  attempts: KnowledgeCheckAttempt[];
  updatedAt: string;
}

export interface LessonRecommendation {
  lessonId: string;
  title: LocalizedText;
  reason: LocalizedText;
  kind: 'continue' | 'next' | 'revise';
}

export interface OfflineLessonManifest {
  version: '1.0.0';
  lessonCount: number;
  studioAudioStatus: 'pending';
  offlineTextReady: boolean;
  speechFallbackNote: LocalizedText;
}

const STORAGE_KEY = 'thiran.member5.learning.v1';

function emptyState(): LearningProgressState {
  return {
    version: 1,
    lastLessonId: null,
    completedLessonIds: [],
    stepProgress: {},
    attempts: [],
    updatedAt: new Date(0).toISOString(),
  };
}

export function loadLearningState(): LearningProgressState {
  if (typeof window === 'undefined') return emptyState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as LearningProgressState;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.completedLessonIds)) {
      return emptyState();
    }
    return parsed;
  } catch {
    return emptyState();
  }
}

export function saveLearningState(state: LearningProgressState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...state, updatedAt: new Date().toISOString() })
    );
  } catch {
    // ignore storage errors
  }
}

export function clearLearningState(): LearningProgressState {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return emptyState();
}

export function markLessonStep(
  state: LearningProgressState,
  lessonId: string,
  stepIndex: number
): LearningProgressState {
  const prev = state.stepProgress[lessonId] ?? 0;
  const next: LearningProgressState = {
    ...state,
    lastLessonId: lessonId,
    stepProgress: {
      ...state.stepProgress,
      [lessonId]: Math.max(prev, stepIndex),
    },
    updatedAt: new Date().toISOString(),
  };
  saveLearningState(next);
  return next;
}

export function recordCheckAttempt(
  state: LearningProgressState,
  attempt: Omit<KnowledgeCheckAttempt, 'attemptedAt'>
): LearningProgressState {
  const next: LearningProgressState = {
    ...state,
    lastLessonId: attempt.lessonId,
    attempts: [{ ...attempt, attemptedAt: new Date().toISOString() }, ...state.attempts].slice(0, 200),
    updatedAt: new Date().toISOString(),
  };
  saveLearningState(next);
  return next;
}

export function markLessonCompleted(
  state: LearningProgressState,
  lessonId: string
): LearningProgressState {
  const completed = state.completedLessonIds.includes(lessonId)
    ? state.completedLessonIds
    : [...state.completedLessonIds, lessonId];
  const next: LearningProgressState = {
    ...state,
    lastLessonId: lessonId,
    completedLessonIds: completed,
    updatedAt: new Date().toISOString(),
  };
  saveLearningState(next);
  return next;
}

/**
 * Deterministic, explainable recommendation engine.
 * Zero external AI APIs, zero body comparisons, zero fixed talent predictions.
 */
export function getRecommendedLessons(state: LearningProgressState): LessonRecommendation[] {
  const recs: LessonRecommendation[] = [];
  const completed = new Set(state.completedLessonIds);

  // 1. Continue last unfinished lesson
  if (state.lastLessonId && !completed.has(state.lastLessonId)) {
    const lesson = SAMPLE_LESSONS.find((l) => l.id === state.lastLessonId);
    if (lesson) {
      recs.push({
        lessonId: lesson.id,
        title: lesson.title,
        kind: 'continue',
        reason: {
          'en-IN': 'You started this lesson earlier—pick up right where you left off.',
          'ta-IN': 'இந்தப் பாடத்தை முன்பு தொடங்கியிருந்தீர்கள்—விட்ட இடத்திலிருந்து தொடரலாம்.',
        },
      });
    }
  }

  // 2. Revise any lesson with a recent missed knowledge check
  const missedLessonId = state.attempts.find((a) => !a.correct)?.lessonId;
  if (missedLessonId && missedLessonId !== state.lastLessonId) {
    const lesson = SAMPLE_LESSONS.find((l) => l.id === missedLessonId);
    if (lesson) {
      recs.push({
        lessonId: lesson.id,
        title: lesson.title,
        kind: 'revise',
        reason: {
          'en-IN': 'Revisit this concept to strengthen an earlier knowledge check.',
          'ta-IN': 'முந்தைய கேள்வியை வலுப்படுத்த இந்தக் கருத்தை மீண்டும் ஒருமுறை பாருங்கள்.',
        },
      });
    }
  }

  // 3. Suggest next logical uncompleted lesson
  const nextLesson = SAMPLE_LESSONS.find(
    (l) => !completed.has(l.id) && !recs.some((r) => r.lessonId === l.id)
  );
  if (nextLesson) {
    recs.push({
      lessonId: nextLesson.id,
      title: nextLesson.title,
      kind: 'next',
      reason: {
        'en-IN':
          completed.size === 0
            ? 'Recommended starting lesson to learn how Thiran works safely.'
            : 'Logical next step based on your completed lessons.',
        'ta-IN':
          completed.size === 0
            ? 'திறனைப் பாதுகாப்பாகப் பயன்படுத்தப் பரிந்துரைக்கப்படும் முதல் பாடம்.'
            : 'நீங்கள் முடித்த பாடங்களின் அடிப்படையில் அடுத்த பாடம்.',
      },
    });
  }

  return recs;
}

export function getOfflineLessonManifest(): OfflineLessonManifest {
  return {
    version: '1.0.0',
    lessonCount: SAMPLE_LESSONS.length,
    studioAudioStatus: 'pending',
    offlineTextReady: SAMPLE_LESSONS.every((l) => l.offlineAvailable),
    speechFallbackNote: {
      'en-IN': 'Lesson text & knowledge checks work offline once cached; browser speech depends on installed local voices.',
      'ta-IN': 'ஒருமுறை சேமிக்கப்பட்ட பாட உரையும் கேள்விகளும் இணையம் இன்றியும் இயங்கும்; குரல் வசதி சாதனத்தைப் பொறுத்தது.',
    },
  };
}

/** Explicit authorization gate for coach access to student evidence (Module 8). */
export function canCoachAccessEvidence(params: {
  role: string;
  explicitConsentGranted: boolean;
  isMinor: boolean;
  guardianApproved: boolean;
}): { allowed: boolean; reason: LocalizedText } {
  if (params.role !== 'coach' && params.role !== 'admin') {
    return {
      allowed: false,
      reason: {
        'en-IN': 'Only authorized coaches or reviewers can open shared evidence.',
        'ta-IN': 'அனுமதிக்கப்பட்ட பயிற்சியாளர்கள் மட்டுமே பகிரப்பட்ட ஆதாரத்தைப் பார்க்க முடியும்.',
      },
    };
  }
  if (!params.explicitConsentGranted) {
    return {
      allowed: false,
      reason: {
        'en-IN': 'Student has not authorized access to this session evidence.',
        'ta-IN': 'இந்த அமர்வு ஆதாரத்தைப் பார்க்க மாணவர் இன்னும் அனுமதி வழங்கவில்லை.',
      },
    };
  }
  if (params.isMinor && !params.guardianApproved) {
    return {
      allowed: false,
      reason: {
        'en-IN': 'Guardian approval is required before a coach views a minor’s session.',
        'ta-IN': 'சிறுவர்களின் அமர்வைப் பயிற்சியாளர் பார்க்கப் பெற்றோர் ஒப்புதல் அவசியம்.',
      },
    };
  }
  return {
    allowed: true,
    reason: {
      'en-IN': 'Authorized for read-only evidence review.',
      'ta-IN': 'வாசிப்பதற்கான ஆதார மறுஆய்வுக்கு அனுமதி உள்ளது.',
    },
  };
}

export function getLocaleCode(lang: string): Member5Locale {
  return lang === 'ta' ? 'ta-IN' : 'en-IN';
}
