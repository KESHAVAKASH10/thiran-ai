import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AssessmentEntryMode,
  AssessmentRuleMode,
  AssessmentState,
  AthleteProfile,
  EvidenceReceipt,
  LandmarkFrame,
  LanguageCode,
  PracticeLevel,
  ReadinessReasonCode,
  SavedSessionRecord,
  StrictResultRecord,
  UserPreferences,
} from '@thiran/contracts';
import { setDocumentLanguage } from '@/i18n';
import { sessionStorageAdapter } from '@/adapters/sessionStorageAdapter';
import { databaseAdapter } from '@/adapters/databaseAdapter';
import {
  getActiveSupabaseProfile,
  isSupabaseConfigured,
  signOutFromSupabase,
} from '@/adapters/supabaseClient';
import { getFramesForProtocol, SAMPLE_SPRINT_FRAMES } from '@/adapters/sampleData';

export interface ActiveAssessmentSession {
  sessionId: string;
  sportId: string;
  protocolId: string;
  source: 'sample' | 'live';
  entryMode: AssessmentEntryMode;
  ruleMode: AssessmentRuleMode;
  goalReps?: number;
  goalCompleted?: boolean;
  goalDurationMs?: number;
  practiceLevel?: PracticeLevel;
  state: AssessmentState;
  reasonCodes: ReadinessReasonCode[];
  currentFrame: LandmarkFrame;
  elapsedMs: number;
  progressPercent: number;
  receipt: EvidenceReceipt | null;
  errorMessage?: string;
}

interface AppContextValue {
  preferences: UserPreferences;
  effectiveReducedMotion: boolean;
  setLanguage: (lang: LanguageCode) => void;
  setReducedMotion: (val: boolean) => void;
  setLowPowerMode: (val: boolean) => void;
  setAudioCuesEnabled: (val: boolean) => void;
  currentProfile: AthleteProfile;
  signInProfile: (profile: AthleteProfile) => void;
  signOutToGuest: () => void;
  dbResults: StrictResultRecord[];
  dbAthletes: AthleteProfile[];
  refreshDatabase: () => void;
  saveStrictOrGoalResult: (record: StrictResultRecord) => void;
  recoverableSession: SavedSessionRecord | null;
  refreshSessions: () => void;
  savedSessions: SavedSessionRecord[];
  clearSavedSessions: () => void;
  assessment: ActiveAssessmentSession;
  setAssessment: React.Dispatch<React.SetStateAction<ActiveAssessmentSession>>;
  resetAssessment: (sportId?: string, protocolId?: string) => void;
  saveCompletedOrPausedSession: (next: ActiveAssessmentSession, recoverable?: boolean) => void;
}

const DEFAULT_ASSESSMENT: ActiveAssessmentSession = {
  sessionId: 'draft-session',
  sportId: 'sprint',
  protocolId: 'proto_sprint_drive',
  source: 'sample',
  entryMode: 'quick',
  ruleMode: 'practice',
  state: 'idle',
  reasonCodes: [],
  currentFrame: SAMPLE_SPRINT_FRAMES[0],
  elapsedMs: 0,
  progressPercent: 0,
  receipt: null,
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [preferences, setPreferences] = useState<UserPreferences>(() =>
    sessionStorageAdapter.getPreferences()
  );
  const [osReducedMotion, setOsReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [savedSessions, setSavedSessions] = useState<SavedSessionRecord[]>(() =>
    sessionStorageAdapter.listSessions()
  );
  const [currentProfile, setCurrentProfile] = useState<AthleteProfile>(() =>
    databaseAdapter.getCurrentProfile()
  );
  const [dbResults, setDbResults] = useState<StrictResultRecord[]>(() =>
    databaseAdapter.listResults()
  );
  const [dbAthletes, setDbAthletes] = useState<AthleteProfile[]>(() =>
    databaseAdapter.listAthletes()
  );
  const [assessment, setAssessment] = useState<ActiveAssessmentSession>(DEFAULT_ASSESSMENT);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setOsReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const effectiveReducedMotion = osReducedMotion || preferences.reducedMotion;

  useEffect(() => {
    document.documentElement.setAttribute(
      'data-reduced-motion',
      effectiveReducedMotion ? 'true' : 'false'
    );
  }, [effectiveReducedMotion]);

  useEffect(() => {
    setDocumentLanguage(preferences.language);
  }, [preferences.language]);

  const updatePreferences = useCallback((updater: (prev: UserPreferences) => UserPreferences) => {
    setPreferences((prev) => {
      const next = updater(prev);
      sessionStorageAdapter.savePreferences(next);
      return next;
    });
  }, []);

  const setLanguage = useCallback(
    (language: LanguageCode) => {
      updatePreferences((prev) => ({ ...prev, language }));
      setDocumentLanguage(language);
    },
    [updatePreferences]
  );

  const setReducedMotion = useCallback(
    (reducedMotion: boolean) => {
      updatePreferences((prev) => ({ ...prev, reducedMotion }));
    },
    [updatePreferences]
  );

  const setLowPowerMode = useCallback(
    (lowPowerMode: boolean) => {
      updatePreferences((prev) => ({ ...prev, lowPowerMode }));
    },
    [updatePreferences]
  );

  const setAudioCuesEnabled = useCallback(
    (audioCuesEnabled: boolean) => {
      updatePreferences((prev) => ({ ...prev, audioCuesEnabled }));
    },
    [updatePreferences]
  );

  const refreshSessions = useCallback(() => {
    setSavedSessions(sessionStorageAdapter.listSessions());
  }, []);

  const refreshDatabase = useCallback(() => {
    setDbResults(databaseAdapter.listResults());
    setDbAthletes(databaseAdapter.listAthletes());
  }, []);

  const signInProfile = useCallback((profile: AthleteProfile) => {
    databaseAdapter.saveCurrentProfile(profile);
    setCurrentProfile(profile);
    setDbAthletes(databaseAdapter.listAthletes());
    setDbResults(databaseAdapter.listResults());
  }, []);

  const signOutToGuest = useCallback(() => {
    void signOutFromSupabase();
    const guest = databaseAdapter.signOutToGuest();
    setCurrentProfile(guest);
  }, []);

  // Keep local UI profile strictly aligned with real Supabase Auth session when configured
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    void getActiveSupabaseProfile().then((remoteProfile) => {
      if (!active) return;
      if (remoteProfile) {
        databaseAdapter.saveCurrentProfile(remoteProfile);
        setCurrentProfile(remoteProfile);
        setDbAthletes(databaseAdapter.listAthletes());
      } else {
        // Do not trust stale localStorage profiles when no valid Supabase session exists
        setCurrentProfile((prev) => {
          if (prev.role !== 'guest') {
            return databaseAdapter.signOutToGuest();
          }
          return prev;
        });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const saveStrictOrGoalResult = useCallback((record: StrictResultRecord) => {
    databaseAdapter.saveResult(record);
    setDbResults(databaseAdapter.listResults());
  }, []);

  const clearSavedSessions = useCallback(() => {
    sessionStorageAdapter.clearAllSessions();
    setSavedSessions([]);
  }, []);

  const saveCompletedOrPausedSession = useCallback(
    (next: ActiveAssessmentSession, recoverable = false) => {
      const record: SavedSessionRecord = {
        id: next.sessionId,
        source: next.source === 'live' ? 'personal' : 'sample',
        sportId: next.sportId,
        protocolId: next.protocolId,
        createdAt: next.receipt?.startedAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        state: next.state,
        entryMode: next.entryMode,
        ruleMode: next.ruleMode,
        goalReps: next.goalReps,
        goalCompleted: next.goalCompleted,
        goalDurationMs: next.goalDurationMs,
        practiceLevel: next.practiceLevel,
        athleteId: currentProfile.id,
        athleteName: currentProfile.name,
        district: currentProfile.district,
        receipt: next.receipt ?? undefined,
        recoverable,
      };
      sessionStorageAdapter.saveSession(record);
      setSavedSessions(sessionStorageAdapter.listSessions());

      if (
        next.source === 'live' &&
        (next.state === 'complete' || next.goalCompleted) &&
        next.receipt
      ) {
        const validReps = Number(next.receipt.diagnostics?.validReps ?? 0);
        const invalidReps = Number(next.receipt.diagnostics?.invalidReps ?? 0);
        const unassessableCount = Number(next.receipt.diagnostics?.unassessableCount ?? 0);
        const mistakesCount = Number(next.receipt.diagnostics?.mistakesCount ?? invalidReps);
        const res: StrictResultRecord = {
          id: `res-${next.sessionId}`,
          athleteId: currentProfile.id,
          athleteName: currentProfile.name,
          district: currentProfile.district || 'Unassigned',
          sportId: next.sportId,
          protocolId: next.protocolId,
          ruleMode: next.ruleMode,
          validReps,
          invalidReps,
          unassessableCount,
          durationMs: next.goalDurationMs ?? next.receipt.durationMs ?? next.elapsedMs,
          goalReps: next.goalReps,
          goalCompleted: next.goalCompleted,
          practiceLevel: next.practiceLevel,
          mistakesCount,
          createdAt: new Date().toISOString(),
          isSample: false,
        };
        databaseAdapter.saveResult(res);
        setDbResults(databaseAdapter.listResults());
      }
    },
    [currentProfile]
  );

  const resetAssessment = useCallback((sportId = 'sprint', protocolId = 'proto_sprint_drive') => {
    setAssessment((prev) => ({
      ...DEFAULT_ASSESSMENT,
      sessionId: `session-${Date.now()}`,
      sportId,
      protocolId,
      currentFrame: getFramesForProtocol(protocolId)[0],
      entryMode: prev.entryMode,
    }));
  }, []);

  const recoverableSession = useMemo(
    () =>
      savedSessions.find(
        (s) =>
          s.recoverable &&
          (s.state === 'interrupted' || s.state === 'ready_to_resume' || s.state === 'active')
      ) ?? null,
    [savedSessions]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      preferences,
      effectiveReducedMotion,
      setLanguage,
      setReducedMotion,
      setLowPowerMode,
      setAudioCuesEnabled,
      currentProfile,
      signInProfile,
      signOutToGuest,
      dbResults,
      dbAthletes,
      refreshDatabase,
      saveStrictOrGoalResult,
      recoverableSession,
      refreshSessions,
      savedSessions,
      clearSavedSessions,
      assessment,
      setAssessment,
      resetAssessment,
      saveCompletedOrPausedSession,
    }),
    [
      preferences,
      effectiveReducedMotion,
      setLanguage,
      setReducedMotion,
      setLowPowerMode,
      setAudioCuesEnabled,
      currentProfile,
      signInProfile,
      signOutToGuest,
      dbResults,
      dbAthletes,
      refreshDatabase,
      saveStrictOrGoalResult,
      recoverableSession,
      refreshSessions,
      savedSessions,
      clearSavedSessions,
      assessment,
      resetAssessment,
      saveCompletedOrPausedSession,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppProvider');
  }
  return ctx;
}
