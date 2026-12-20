import type {
  ConsentRecord,
  SavedSessionRecord,
  SessionStorageAdapter,
  SkillPassport,
  UserPreferences,
} from '@thiran/contracts';

const PREFS_KEY = 'thiran.preferences.v1';
const CONSENT_KEY = 'thiran.consent.v1';
const SESSIONS_KEY = 'thiran.sessions.v1';

const DEFAULT_CONSENT: ConsentRecord = {
  cameraPermissionPrompted: false,
  localSessionSaveConsent: true,
  updatedAt: new Date(0).toISOString(),
};

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota or private browsing fallback
  }
}

export class LocalSessionStorageAdapter implements SessionStorageAdapter {
  getPreferences(): UserPreferences {
    const stored = safeReadJson<Partial<UserPreferences>>(PREFS_KEY, {});
    return {
      language: stored.language === 'ta' ? 'ta' : 'en',
      reducedMotion: Boolean(stored.reducedMotion),
      lowPowerMode: Boolean(stored.lowPowerMode),
      audioCuesEnabled: stored.audioCuesEnabled !== false,
    };
  }

  savePreferences(prefs: UserPreferences): void {
    safeWriteJson(PREFS_KEY, prefs);
  }

  getConsent(): ConsentRecord {
    return safeReadJson<ConsentRecord>(CONSENT_KEY, DEFAULT_CONSENT);
  }

  saveConsent(consent: ConsentRecord): void {
    safeWriteJson(CONSENT_KEY, consent);
  }

  listSessions(): SavedSessionRecord[] {
    const items = safeReadJson<SavedSessionRecord[]>(SESSIONS_KEY, []);
    return Array.isArray(items) ? items : [];
  }

  saveSession(record: SavedSessionRecord): void {
    const current = this.listSessions();
    const index = current.findIndex((item) => item.id === record.id);
    const next = [...current];
    if (index >= 0) {
      next[index] = record;
    } else {
      next.unshift(record);
    }
    safeWriteJson(SESSIONS_KEY, next.slice(0, 30));
  }

  getRecoverableSession(): SavedSessionRecord | null {
    const items = this.listSessions();
    return (
      items.find(
        (item) =>
          item.recoverable &&
          (item.state === 'interrupted' || item.state === 'ready_to_resume' || item.state === 'active')
      ) ?? null
    );
  }

  clearRecoverableSession(sessionId?: string): void {
    const items = this.listSessions();
    const next = items.map((item) =>
      !sessionId || item.id === sessionId ? { ...item, recoverable: false } : item
    );
    safeWriteJson(SESSIONS_KEY, next);
  }

  clearAllSessions(): void {
    safeWriteJson(SESSIONS_KEY, []);
  }

  getSkillPassport(): SkillPassport {
    const sessions = this.listSessions();
    const personalCompleted = sessions.filter((s) => s.source === 'personal' && s.state === 'complete');
    const sampleCompleted = sessions.filter((s) => s.source === 'sample' && s.state === 'complete');
    const sportsExplored = Array.from(new Set(sessions.map((s) => s.sportId)));

    return {
      guestMode: true,
      accountStatus: 'guest_local',
      displayName: 'Guest Athlete',
      sportsExplored,
      completedPersonalCount: personalCompleted.length,
      completedSampleCount: sampleCompleted.length,
      badges: personalCompleted.slice(0, 3).map((session) => ({
        id: `badge-${session.id}`,
        titleKey: `protocols.${session.protocolId}`,
        fallbackTitle: session.sportId,
        earnedAt: session.updatedAt,
        sportId: session.sportId,
      })),
    };
  }

  getBackendStatus(): { syncConnected: boolean; statusKey: string } {
    return {
      syncConnected: false,
      statusKey: 'progress.backendPendingNote',
    };
  }
}

export const sessionStorageAdapter = new LocalSessionStorageAdapter();
