import type {
  AssessmentRuleMode,
  AthleteProfile,
  StrictResultRecord,
  UserRole,
} from '@thiran/contracts';

const PROFILE_KEY = 'thiran.auth.profile.v1';
const ATHLETES_KEY = 'thiran.db.athletes.v1';
const RESULTS_KEY = 'thiran.db.results.v1';

export interface ThiranDatabaseAdapter {
  getCurrentProfile(): AthleteProfile;
  saveCurrentProfile(profile: AthleteProfile): void;
  signOutToGuest(): AthleteProfile;
  listAthletes(): AthleteProfile[];
  listResults(): StrictResultRecord[];
  saveResult(record: StrictResultRecord): void;
  getDistrictLeaderboard(filters?: {
    district?: string;
    sportId?: string;
    ruleMode?: AssessmentRuleMode | 'all';
  }): StrictResultRecord[];
  exportResultsCsv(): string;
  getConnectionStatus(): { connected: boolean; mode: 'local_preview' | 'remote_db'; labelKey: string };
}

declare global {
  interface Window {
    __THIRAN_DB_ADAPTER__?: {
      syncResult?: (record: StrictResultRecord) => Promise<void> | void;
      syncProfile?: (profile: AthleteProfile) => Promise<void> | void;
    };
  }
}

export const GUEST_PROFILE: AthleteProfile = {
  id: 'guest-local',
  role: 'guest',
  name: 'Guest Athlete',
  district: '',
  preferredSports: [],
  createdAt: new Date(0).toISOString(),
};

const SEED_ATHLETES: AthleteProfile[] = [
  {
    id: 'sample-ath-1',
    role: 'athlete',
    name: 'Karthik M.',
    district: 'Chennai',
    preferredSports: ['sprint', 'squat'],
    createdAt: '2026-11-10T08:00:00Z',
    isSample: true,
  },
  {
    id: 'sample-ath-2',
    role: 'athlete',
    name: 'Ananya S.',
    district: 'Coimbatore',
    preferredSports: ['badminton', 'vertical_jump'],
    createdAt: '2026-11-12T08:00:00Z',
    isSample: true,
  },
  {
    id: 'sample-ath-3',
    role: 'athlete',
    name: 'Arun Kumar',
    district: 'Madurai',
    preferredSports: ['kabaddi', 'pullup'],
    createdAt: '2026-11-14T08:00:00Z',
    isSample: true,
  },
  {
    id: 'sample-ath-4',
    role: 'athlete',
    name: 'Divya R.',
    district: 'Trichy',
    preferredSports: ['pushup', 'football'],
    createdAt: '2026-11-15T08:00:00Z',
    isSample: true,
  },
  {
    id: 'sample-ath-5',
    role: 'athlete',
    name: 'Praveen K.',
    district: 'Salem',
    preferredSports: ['cricket', 'sprint'],
    createdAt: '2026-11-16T08:00:00Z',
    isSample: true,
  },
  {
    id: 'sample-ath-6',
    role: 'athlete',
    name: 'Meena V.',
    district: 'Chennai',
    preferredSports: ['squat', 'pushup'],
    createdAt: '2026-11-17T08:00:00Z',
    isSample: true,
  },
];

const SEED_RESULTS: StrictResultRecord[] = [
  {
    id: 'sample-res-1',
    athleteId: 'sample-ath-1',
    athleteName: 'Karthik M.',
    district: 'Chennai',
    sportId: 'squat',
    protocolId: 'proto_squat_depth',
    ruleMode: 'strict',
    validReps: 22,
    invalidReps: 1,
    unassessableCount: 0,
    durationMs: 41200,
    goalReps: 20,
    goalCompleted: true,
    practiceLevel: 'advanced',
    mistakesCount: 1,
    createdAt: '2026-12-01T07:15:00Z',
    isSample: true,
  },
  {
    id: 'sample-res-2',
    athleteId: 'sample-ath-2',
    athleteName: 'Ananya S.',
    district: 'Coimbatore',
    sportId: 'vertical_jump',
    protocolId: 'proto_vertical_jump',
    ruleMode: 'strict',
    validReps: 18,
    invalidReps: 0,
    unassessableCount: 0,
    durationMs: 36800,
    goalReps: 15,
    goalCompleted: true,
    practiceLevel: 'advanced',
    mistakesCount: 0,
    createdAt: '2026-12-02T09:10:00Z',
    isSample: true,
  },
  {
    id: 'sample-res-3',
    athleteId: 'sample-ath-3',
    athleteName: 'Arun Kumar',
    district: 'Madurai',
    sportId: 'pullup',
    protocolId: 'proto_pullup_rep',
    ruleMode: 'strict',
    validReps: 14,
    invalidReps: 2,
    unassessableCount: 0,
    durationMs: 48500,
    goalReps: 12,
    goalCompleted: true,
    practiceLevel: 'advanced',
    mistakesCount: 2,
    createdAt: '2026-12-03T16:40:00Z',
    isSample: true,
  },
  {
    id: 'sample-res-4',
    athleteId: 'sample-ath-4',
    athleteName: 'Divya R.',
    district: 'Trichy',
    sportId: 'pushup',
    protocolId: 'proto_pushup_form',
    ruleMode: 'strict',
    validReps: 20,
    invalidReps: 1,
    unassessableCount: 0,
    durationMs: 44100,
    goalReps: 20,
    goalCompleted: true,
    practiceLevel: 'advanced',
    mistakesCount: 1,
    createdAt: '2026-12-04T06:50:00Z',
    isSample: true,
  },
  {
    id: 'sample-res-5',
    athleteId: 'sample-ath-5',
    athleteName: 'Praveen K.',
    district: 'Salem',
    sportId: 'sprint',
    protocolId: 'proto_sprint_drive',
    ruleMode: 'strict',
    validReps: 28,
    invalidReps: 2,
    unassessableCount: 0,
    durationMs: 32500,
    goalReps: 25,
    goalCompleted: true,
    practiceLevel: 'advanced',
    mistakesCount: 2,
    createdAt: '2026-12-05T07:30:00Z',
    isSample: true,
  },
  {
    id: 'sample-res-6',
    athleteId: 'sample-ath-6',
    athleteName: 'Meena V.',
    district: 'Chennai',
    sportId: 'pushup',
    protocolId: 'proto_pushup_form',
    ruleMode: 'practice',
    validReps: 15,
    invalidReps: 1,
    unassessableCount: 0,
    durationMs: 34200,
    goalReps: 15,
    goalCompleted: true,
    practiceLevel: 'beginner',
    mistakesCount: 1,
    createdAt: '2026-12-06T18:15:00Z',
    isSample: true,
  },
];

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage limits
  }
}

export class LocalDatabaseAdapter implements ThiranDatabaseAdapter {
  getCurrentProfile(): AthleteProfile {
    const saved = safeRead<AthleteProfile | null>(PROFILE_KEY, null);
    if (!saved || !saved.role) return GUEST_PROFILE;
    return saved;
  }

  saveCurrentProfile(profile: AthleteProfile): void {
    safeWrite(PROFILE_KEY, profile);
    if (profile.role === 'athlete') {
      const athletes = safeRead<AthleteProfile[]>(ATHLETES_KEY, []);
      const idx = athletes.findIndex((a) => a.id === profile.id);
      const next = [...athletes];
      if (idx >= 0) next[idx] = profile;
      else next.unshift(profile);
      safeWrite(ATHLETES_KEY, next);
    }
    try {
      void window.__THIRAN_DB_ADAPTER__?.syncProfile?.(profile);
    } catch {
      // ignore remote hook errors during local preview
    }
  }

  signOutToGuest(): AthleteProfile {
    try {
      window.localStorage.removeItem(PROFILE_KEY);
    } catch {
      // ignore
    }
    return GUEST_PROFILE;
  }

  listAthletes(): AthleteProfile[] {
    const stored = safeRead<AthleteProfile[]>(ATHLETES_KEY, []);
    const byId = new Map<string, AthleteProfile>();
    for (const ath of stored) byId.set(ath.id, ath);
    for (const seed of SEED_ATHLETES) {
      if (!byId.has(seed.id)) byId.set(seed.id, seed);
    }
    return Array.from(byId.values());
  }

  listResults(): StrictResultRecord[] {
    const stored = safeRead<StrictResultRecord[]>(RESULTS_KEY, []);
    return [...(Array.isArray(stored) ? stored : []), ...SEED_RESULTS];
  }

  saveResult(record: StrictResultRecord): void {
    const current = safeRead<StrictResultRecord[]>(RESULTS_KEY, []);
    const next = [record, ...current.filter((r) => r.id !== record.id)].slice(0, 200);
    safeWrite(RESULTS_KEY, next);
    try {
      void window.__THIRAN_DB_ADAPTER__?.syncResult?.(record);
    } catch {
      // ignore remote hook errors during local preview
    }
  }

  getDistrictLeaderboard(filters?: {
    district?: string;
    sportId?: string;
    ruleMode?: AssessmentRuleMode | 'all';
  }): StrictResultRecord[] {
    const district = filters?.district && filters.district !== 'all' ? filters.district.toLowerCase() : null;
    const sportId = filters?.sportId && filters.sportId !== 'all' ? filters.sportId : null;
    const ruleMode = filters?.ruleMode && filters.ruleMode !== 'all' ? filters.ruleMode : null;

    const filtered = this.listResults().filter((r) => {
      if (district && r.district.toLowerCase() !== district) return false;
      if (sportId && r.sportId !== sportId) return false;
      if (ruleMode && r.ruleMode !== ruleMode) return false;
      return true;
    });

    // Strict rankings prioritize validReps desc, then fewer mistakes, then faster durationMs
    return filtered.sort((a, b) => {
      if (b.validReps !== a.validReps) return b.validReps - a.validReps;
      if (a.mistakesCount !== b.mistakesCount) return a.mistakesCount - b.mistakesCount;
      return a.durationMs - b.durationMs;
    });
  }

  exportResultsCsv(): string {
    const header = [
      'Athlete',
      'District',
      'Sport',
      'Mode',
      'ValidReps',
      'InvalidReps',
      'Mistakes',
      'DurationSec',
      'GoalReps',
      'GoalCompleted',
      'Source',
      'Date',
    ];
    const rows = this.listResults().map((r) =>
      [
        `"${r.athleteName.replace(/"/g, '""')}"`,
        `"${r.district.replace(/"/g, '""')}"`,
        r.sportId,
        r.ruleMode,
        r.validReps,
        r.invalidReps,
        r.mistakesCount,
        (r.durationMs / 1000).toFixed(1),
        r.goalReps ?? '',
        r.goalCompleted ? 'yes' : 'no',
        r.isSample ? 'sample' : 'athlete',
        r.createdAt,
      ].join(',')
    );
    return [header.join(','), ...rows].join('\n');
  }

  getConnectionStatus(): { connected: boolean; mode: 'local_preview' | 'remote_db'; labelKey: string } {
    const remote = typeof window !== 'undefined' && Boolean(window.__THIRAN_DB_ADAPTER__?.syncResult);
    return {
      connected: remote,
      mode: remote ? 'remote_db' : 'local_preview',
      labelKey: remote ? 'db.connectedRemote' : 'db.localPreviewNotice',
    };
  }
}

export interface AthleteCardStats {
  overall: number | null;
  strength: number;
  form: number;
  endurance: number;
  consistency: number;
  speed: number;
  agility: number;
  strictReps: number;
  totalValidReps: number;
  bestGoalTimeMs: number | null;
  sessionsCount: number;
  hasPersonalStrict: boolean;
  role: UserRole;
}

export function computeAthleteCardStats(
  athlete: AthleteProfile,
  results: StrictResultRecord[]
): AthleteCardStats {
  const mine = results.filter((r) => r.athleteId === athlete.id || (athlete.role === 'athlete' && r.athleteName === athlete.name && r.district === athlete.district));
  const strictRuns = mine.filter((r) => r.ruleMode === 'strict');
  const totalValidReps = mine.reduce((sum, r) => sum + r.validReps, 0);
  const strictReps = strictRuns.reduce((sum, r) => sum + r.validReps, 0);
  const totalAttempts = mine.reduce((sum, r) => sum + r.validReps + r.invalidReps, 0);
  const formRatio = totalAttempts > 0 ? totalValidReps / totalAttempts : 0;
  const completedGoals = mine.filter((r) => r.goalCompleted && r.durationMs > 0);
  const bestGoalTimeMs = completedGoals.length
    ? Math.min(...completedGoals.map((r) => r.durationMs))
    : null;

  if (mine.length === 0) {
    return {
      overall: null,
      strength: 0,
      form: 0,
      endurance: 0,
      consistency: 0,
      speed: 0,
      agility: 0,
      strictReps: 0,
      totalValidReps: 0,
      bestGoalTimeMs: null,
      sessionsCount: 0,
      hasPersonalStrict: false,
      role: athlete.role,
    };
  }

  const clampStat = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  const uniqueSports = new Set(mine.map((r) => r.sportId)).size;
  const strength = clampStat((strictReps / 30) * 100);
  const form = totalAttempts > 0 ? clampStat(formRatio * 100) : 0;
  const endurance = clampStat((totalValidReps / 60) * 100);
  const consistency = clampStat(mine.length * 12 + completedGoals.length * 18);
  const speed =
    completedGoals.length > 0 && bestGoalTimeMs
      ? clampStat((40000 / Math.max(15000, bestGoalTimeMs)) * 100)
      : 0;
  const agility = clampStat((uniqueSports / 5) * 100);
  const overall = Math.round((strength + form + endurance + consistency + speed + agility) / 6);

  return {
    overall,
    strength,
    form,
    endurance,
    consistency,
    speed,
    agility,
    strictReps,
    totalValidReps,
    bestGoalTimeMs,
    sessionsCount: mine.length,
    hasPersonalStrict: strictRuns.length > 0,
    role: athlete.role,
  };
}

export const databaseAdapter = new LocalDatabaseAdapter();
