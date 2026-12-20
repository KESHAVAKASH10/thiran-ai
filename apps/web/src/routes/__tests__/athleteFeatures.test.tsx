import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MonoFusion, exerciseProtocol, type PoseObservation } from '@thiran/monofusion';
import { computeAthleteCardStats, databaseAdapter } from '@/adapters/databaseAdapter';
import { CelebrationCard, formatGoalDuration } from '@/components/assess/CelebrationCard';
import { getSportPracticePlan } from '@/data/sportPracticePlans';

// In-memory mock of Supabase Auth so tests verify strict credential checks without polluting live Supabase
const mockUsers = new Map<
  string,
  { id: string; password: string; role: 'athlete' | 'admin'; name: string; district: string; preferredSports: string[] }
>();
let mockActiveUserId: string | null = null;

vi.mock('@/adapters/supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: null,
  checkSupabaseHealth: async () => ({
    configured: true,
    reachable: true,
    schemaReady: true,
    detail: 'Mock Supabase ready',
  }),
  registerSupabaseDbAdapter: () => {},
  registerWithSupabase: async (params: {
    email: string;
    password: string;
    name: string;
    district: string;
    preferredSports: string[];
  }) => {
    const key = params.email.trim().toLowerCase();
    if (mockUsers.has(key)) {
      return { ok: false, error: 'This email is already registered. Please sign in instead.' };
    }
    const id = `sb-user-${mockUsers.size + 1}`;
    const entry = {
      id,
      password: params.password,
      role: 'athlete' as const,
      name: params.name.trim(),
      district: params.district.trim(),
      preferredSports: params.preferredSports,
    };
    mockUsers.set(key, entry);
    mockActiveUserId = key;
    return {
      ok: true,
      needsEmailConfirm: false,
      profile: {
        id,
        role: 'athlete' as const,
        name: entry.name,
        district: entry.district,
        preferredSports: entry.preferredSports,
        createdAt: new Date().toISOString(),
      },
    };
  },
  signInWithSupabase: async (params: {
    email: string;
    password: string;
    role: 'athlete' | 'admin';
  }) => {
    const key = params.email.trim().toLowerCase();
    const entry = mockUsers.get(key);
    if (!entry || entry.password !== params.password) {
      return {
        ok: false,
        error: 'Invalid email or password. Register an account first if you are a new user.',
      };
    }
    if (params.role === 'admin' && entry.role !== 'admin') {
      return {
        ok: false,
        error:
          'This account does not have Administrator privileges. Assign platform_admin in public.user_roles first.',
      };
    }
    mockActiveUserId = key;
    return {
      ok: true,
      profile: {
        id: entry.id,
        role: params.role,
        name: entry.name,
        district: entry.district,
        preferredSports: entry.preferredSports,
        createdAt: new Date().toISOString(),
      },
    };
  },
  signOutFromSupabase: async () => {
    mockActiveUserId = null;
  },
  getActiveSupabaseProfile: async () => {
    if (!mockActiveUserId) return null;
    const entry = mockUsers.get(mockActiveUserId);
    if (!entry) return null;
    return {
      id: entry.id,
      role: entry.role,
      name: entry.name,
      district: entry.district,
      preferredSports: entry.preferredSports,
      createdAt: new Date().toISOString(),
    };
  },
}));

import App from '@/App';

function squatPose(ts: number, hipY: number, kneeX: number): PoseObservation {
  const pts = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
    visibility: 0.96,
    presence: 0.96,
  }));
  pts[0] = { x: 0.5, y: 0.22, z: 0, visibility: 0.98, presence: 0.98 };
  pts[11] = { x: 0.45, y: 0.34, z: -0.05, visibility: 0.98, presence: 0.98 };
  pts[12] = { x: 0.55, y: 0.34, z: 0.05, visibility: 0.98, presence: 0.98 };
  pts[23] = { x: 0.47, y: hipY, z: -0.04, visibility: 0.98, presence: 0.98 };
  pts[24] = { x: 0.53, y: hipY, z: 0.04, visibility: 0.98, presence: 0.98 };
  pts[25] = { x: kneeX, y: 0.70, z: -0.04, visibility: 0.97, presence: 0.97 };
  pts[26] = { x: kneeX + 0.05, y: 0.70, z: 0.04, visibility: 0.97, presence: 0.97 };
  pts[27] = { x: 0.47, y: 0.88, z: -0.04, visibility: 0.97, presence: 0.97 };
  pts[28] = { x: 0.53, y: 0.88, z: 0.04, visibility: 0.97, presence: 0.97 };
  return {
    frameId: `f-${ts}`,
    timestampMs: ts,
    width: 640,
    height: 480,
    landmarks: pts,
    worldLandmarks: pts,
    subjectCount: 1,
    source: 'synthetic',
    modelVersion: 'test',
  };
}

describe('Thiran Athlete Features (Strict, Pause/Resume, Celebration, Auth, Leaderboard, FIFA Card, Plans)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockUsers.clear();
    mockActiveUserId = null;
    mockUsers.set('admin@thiran.local', {
      id: 'sb-admin-1',
      password: 'correct-admin-password',
      role: 'admin',
      name: 'District Admin',
      district: 'All Districts',
      preferredSports: [],
    });
  });

  it('preserves exact rep counts across pause and resume in MonoFusion without resetting to 0', async () => {
    const video = document.createElement('video');
    const engine = new MonoFusion(video, exerciseProtocol('squat', { simpleMode: true }), {
      exercise: 'squat',
      exerciseOptions: { simpleMode: true },
    });
    engine.startSynthetic();

    // Rep 1 before pause
    engine.processObservation(squatPose(100, 0.50, 0.47));
    engine.processObservation(squatPose(260, 0.65, 0.60));
    engine.processObservation(squatPose(460, 0.50, 0.47));
    expect(engine.exercise?.validCount).toBe(1);

    // Pause and resume
    engine.pause('USER_PAUSED');
    expect(engine.exercise?.validCount).toBe(1);
    await engine.resume();
    expect(engine.exercise?.validCount).toBe(1);

    // Rep 2 after resume increments cleanly to 2 (never restarts at 0!)
    engine.processObservation(squatPose(1200, 0.50, 0.47));
    engine.processObservation(squatPose(1380, 0.65, 0.60));
    engine.processObservation(squatPose(1580, 0.50, 0.47));
    expect(engine.exercise?.validCount).toBe(2);

    // restoreCounts restores exact counts across recreated engine instance
    const restored = new MonoFusion(video, exerciseProtocol('squat', { simpleMode: true }), {
      exercise: 'squat',
      exerciseOptions: { simpleMode: true },
    });
    restored.exercise?.restoreCounts(7, 2, 1);
    expect(restored.exercise?.validCount).toBe(7);
    expect(restored.exercise?.invalidCount).toBe(2);
    expect(restored.exercise?.unassessableCount).toBe(1);

    engine.dispose();
    restored.dispose();
  });

  it('builds sport practice plans with fewer exercises & reps for Beginner vs more for Advanced', () => {
    const plan = getSportPracticePlan('sprint');
    expect(plan.levels.beginner.length).toBeLessThan(plan.levels.advanced.length);
    const begTotalReps = plan.levels.beginner.reduce((s, e) => s + e.goalReps, 0);
    const advTotalReps = plan.levels.advanced.reduce((s, e) => s + e.goalReps, 0);
    expect(begTotalReps).toBeLessThan(advTotalReps);
  });

  it('renders cracker CelebrationCard with goal count and formatted finish time', () => {
    expect(formatGoalDuration(41200)).toBe('41.2s');
    expect(formatGoalDuration(72500)).toBe('1m 12.5s');
    render(
      <CelebrationCard
        open={true}
        exerciseName="Squat"
        goalReps={20}
        validReps={20}
        durationMs={41200}
        ruleMode="strict"
        onClose={() => {}}
        onContinue={() => {}}
        onFinishAndViewProgress={() => {}}
      />
    );
    expect(screen.getByTestId('goal-celebration-card')).toBeInTheDocument();
    expect(screen.getByTestId('celebration-time')).toHaveTextContent('41.2s');
  });

  it('saves district strict results into databaseAdapter and computes FIFA card ratings', () => {
    const profile = {
      id: 'ath-santhosh-madurai',
      role: 'athlete' as const,
      name: 'Santhosh R.',
      district: 'Madurai',
      preferredSports: ['squat', 'sprint'],
      createdAt: new Date().toISOString(),
    };
    databaseAdapter.saveCurrentProfile(profile);
    databaseAdapter.saveResult({
      id: 'res-strict-1',
      athleteId: profile.id,
      athleteName: profile.name,
      district: profile.district,
      sportId: 'squat',
      protocolId: 'proto_squat_depth',
      ruleMode: 'strict',
      validReps: 25,
      invalidReps: 1,
      unassessableCount: 0,
      durationMs: 39400,
      goalReps: 20,
      goalCompleted: true,
      mistakesCount: 1,
      createdAt: new Date().toISOString(),
    });

    const maduraiBoard = databaseAdapter.getDistrictLeaderboard({
      district: 'Madurai',
      ruleMode: 'strict',
    });
    expect(maduraiBoard[0]?.athleteName).toBe('Santhosh R.');
    expect(databaseAdapter.exportResultsCsv()).toContain('Santhosh R.');

    const stats = computeAthleteCardStats(profile, maduraiBoard);
    expect(stats.overall).not.toBeNull();
    expect(stats.strictReps).toBe(25);
  });

  it('blocks random credentials, registers a new Athlete in Supabase, and signs in only with that email & password', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/login');
    render(<App />);

    // 1. Random email/password must be rejected
    await user.type(await screen.findByTestId('login-athlete-email'), 'random@example.com');
    await user.type(screen.getByTestId('login-athlete-password'), 'wrongpass');
    await user.click(screen.getByTestId('login-athlete-submit'));
    await waitFor(() => {
      expect(screen.getByTestId('login-error-alert')).toHaveTextContent(/Invalid email or password/i);
    });
    expect(screen.queryByTestId('athlete-performance-card')).not.toBeInTheDocument();

    // 2. Register a new account
    await user.click(screen.getByTestId('athlete-mode-register'));
    await user.type(screen.getByTestId('login-athlete-name'), 'Priya K');
    await user.type(screen.getByTestId('login-athlete-district'), 'Coimbatore');
    await user.clear(screen.getByTestId('login-athlete-email'));
    await user.type(screen.getByTestId('login-athlete-email'), 'priya@example.com');
    await user.clear(screen.getByTestId('login-athlete-password'));
    await user.type(screen.getByTestId('login-athlete-password'), 'secret123');
    await user.type(screen.getByTestId('login-athlete-confirm-password'), 'secret123');
    await user.click(screen.getByTestId('login-athlete-register-submit'));

    await waitFor(() => {
      expect(screen.getByTestId('athlete-performance-card')).toBeInTheDocument();
    });
    expect(screen.getByTestId('athlete-performance-card')).toHaveTextContent(/Priya K/i);
    expect(screen.getByTestId('athlete-performance-card')).toHaveTextContent(/Coimbatore/i);
    expect(screen.getByTestId('athlete-performance-card')).toHaveTextContent(/Strength/i);
    expect(screen.getByTestId('athlete-performance-card')).toHaveTextContent(/Form Quality/i);
    expect(screen.getByTestId('athlete-performance-card')).not.toHaveTextContent(/FIFA/i);
  }, 15000);

  it('routes Administrator to dedicated /admin webpage only with verified email/password & admin role', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/login');
    render(<App />);

    await user.click(await screen.findByTestId('login-tab-admin'));

    // Wrong admin password must be rejected
    await user.type(screen.getByTestId('login-admin-email'), 'admin@thiran.local');
    await user.type(screen.getByTestId('login-admin-password'), 'wrong-pass');
    await user.click(screen.getByTestId('login-admin-submit'));
    await waitFor(() => {
      expect(screen.getByTestId('login-error-alert')).toHaveTextContent(/Invalid email or password/i);
    });

    // Valid admin email + password lands on /admin
    await user.clear(screen.getByTestId('login-admin-password'));
    await user.type(screen.getByTestId('login-admin-password'), 'correct-admin-password');
    await user.click(screen.getByTestId('login-admin-submit'));

    await waitFor(() => {
      expect(screen.getByTestId('admin-dashboard-page')).toBeInTheDocument();
    });
    expect(screen.getByTestId('admin-dashboard-export-csv')).toBeInTheDocument();

    // Direct navigation to /learn redirects Admin back to /admin (cannot learn skills)
    window.history.pushState({}, '', '/learn');
    render(<App />);
    await waitFor(() => {
      expect(screen.queryByTestId('sport-practice-plan')).not.toBeInTheDocument();
    });

    // /progress shows Players Progress, NEVER "You are browsing as a Guest"
    window.history.pushState({}, '', '/progress');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByTestId('admin-players-progress')).toBeInTheDocument();
    });
    expect(screen.getByText(/Players’ Recorded Sessions/i)).toBeInTheDocument();
    expect(screen.queryByText(/You are browsing as a Guest/i)).not.toBeInTheDocument();
  });
});
