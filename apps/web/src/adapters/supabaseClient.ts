import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { AthleteProfile, StrictResultRecord, UserRole } from '@thiran/contracts';

const rawEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
const supabaseUrl = (rawEnv.VITE_SUPABASE_URL ?? '').trim();
const supabaseKey = (rawEnv.VITE_SUPABASE_ANON_KEY ?? '').trim();

export const isSupabaseConfigured =
  supabaseUrl.startsWith('https://') &&
  supabaseKey.length > 20 &&
  !supabaseKey.startsWith('sb_secret_');

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export interface SupabaseAuthResult {
  ok: boolean;
  needsEmailConfirm?: boolean;
  profile?: AthleteProfile;
  error?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function mapDbRoleToAppRole(dbRole: string | null | undefined): UserRole | null {
  switch (dbRole) {
    case 'platform_admin':
    case 'institution_admin':
      return 'admin';
    case 'coach':
      return 'coach';
    case 'learner':
      return 'athlete';
    default:
      return null;
  }
}

async function buildProfileFromUser(
  user: User,
  requestedRole: 'athlete' | 'admin'
): Promise<{ profile?: AthleteProfile; roleError?: string }> {
  if (!supabase) return { roleError: 'Supabase is not configured.' };

  const meta = (user.user_metadata ?? {}) as {
    display_name?: string;
    district?: string;
    preferred_sports?: string[];
  };

  if (requestedRole === 'admin') {
    const { data: roleRow } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .maybeSingle();
    const mapped = mapDbRoleToAppRole(roleRow?.role);
    if (mapped !== 'admin') {
      return {
        roleError:
          'This account does not have Administrator privileges. Assign platform_admin in public.user_roles first.',
      };
    }
    const { data: prof } = await supabase
      .from('profiles')
      .select('display_name, district')
      .eq('id', user.id)
      .maybeSingle();
    return {
      profile: {
        id: user.id,
        role: 'admin',
        name: prof?.display_name || meta.display_name || user.email?.split('@')[0] || 'Administrator',
        district: prof?.district || 'All Districts',
        preferredSports: [],
        createdAt: user.created_at || new Date().toISOString(),
      },
    };
  }

  // Athlete profile: read from public.profiles, or upsert from sign-up metadata on first confirmed login
  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('display_name, district')
    .eq('id', user.id)
    .maybeSingle();

  const resolvedName =
    existingProfile?.display_name?.trim() ||
    meta.display_name?.trim() ||
    user.email?.split('@')[0] ||
    'Athlete';
  const resolvedDistrict = existingProfile?.district?.trim() || meta.district?.trim() || 'Unassigned';
  const resolvedSports =
    Array.isArray(meta.preferred_sports) && meta.preferred_sports.length > 0
      ? meta.preferred_sports
      : ['squat'];

  if (!existingProfile) {
    await supabase.from('profiles').upsert({
      id: user.id,
      display_name: resolvedName.slice(0, 80),
      district: resolvedDistrict.slice(0, 80),
      updated_at: new Date().toISOString(),
    });
  }

  return {
    profile: {
      id: user.id,
      role: 'athlete',
      name: resolvedName,
      district: resolvedDistrict,
      preferredSports: resolvedSports,
      createdAt: user.created_at || new Date().toISOString(),
    },
  };
}

/**
 * Registers a brand-new athlete account in Supabase Auth and stores their profile in public.profiles.
 */
export async function registerWithSupabase(params: {
  email: string;
  password: string;
  name: string;
  district: string;
  preferredSports: string[];
}): Promise<SupabaseAuthResult> {
  if (!supabase) {
    return { ok: false, error: 'Supabase is not configured. Check apps/web/.env.local.' };
  }
  const email = params.email.trim().toLowerCase();
  const password = params.password;
  const name = params.name.trim();
  const district = params.district.trim();
  const preferredSports = params.preferredSports.length > 0 ? params.preferredSports : ['squat'];

  if (!name) return { ok: false, error: 'Please enter your full name.' };
  if (!district) return { ok: false, error: 'Please enter your district name.' };
  if (!EMAIL_RE.test(email)) return { ok: false, error: 'Please enter a valid email address.' };
  if (password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters long.' };
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        display_name: name.slice(0, 80),
        district: district.slice(0, 80),
        preferred_sports: preferredSports,
      },
    },
  });

  if (error) {
    const msg = error.message || 'Registration failed.';
    if (/already registered/i.test(msg)) {
      return { ok: false, error: 'This email is already registered. Please sign in instead.' };
    }
    return { ok: false, error: msg };
  }

  // Supabase returns an empty identities array when email already exists with confirmation enabled
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return { ok: false, error: 'This email is already registered. Please sign in instead.' };
  }

  if (!data.user) {
    return { ok: false, error: 'Could not create account. Please try again.' };
  }

  if (!data.session) {
    return { ok: true, needsEmailConfirm: true };
  }

  await supabase.from('profiles').upsert({
    id: data.user.id,
    display_name: name.slice(0, 80),
    district: district.slice(0, 80),
    updated_at: new Date().toISOString(),
  });

  return {
    ok: true,
    needsEmailConfirm: false,
    profile: {
      id: data.user.id,
      role: 'athlete',
      name,
      district,
      preferredSports,
      createdAt: data.user.created_at || new Date().toISOString(),
    },
  };
}

/**
 * Signs in strictly using a registered Supabase email and password.
 * Never falls back to accepting arbitrary local credentials.
 */
export async function signInWithSupabase(params: {
  email: string;
  password: string;
  role: 'athlete' | 'admin';
}): Promise<SupabaseAuthResult> {
  if (!supabase) {
    return { ok: false, error: 'Supabase is not configured. Check apps/web/.env.local.' };
  }
  const email = params.email.trim().toLowerCase();
  const password = params.password;

  if (!EMAIL_RE.test(email)) return { ok: false, error: 'Please enter a valid email address.' };
  if (!password) return { ok: false, error: 'Please enter your password.' };

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.user) {
    const msg = error?.message || '';
    if (/email not confirmed/i.test(msg)) {
      return {
        ok: false,
        error: 'Please confirm your email address via the link sent to your inbox before signing in.',
      };
    }
    return {
      ok: false,
      error: 'Invalid email or password. Register an account first if you are a new user.',
    };
  }

  const built = await buildProfileFromUser(data.user, params.role);
  if (built.roleError || !built.profile) {
    await supabase.auth.signOut();
    return { ok: false, error: built.roleError || 'Account authorization failed.' };
  }

  return { ok: true, profile: built.profile };
}

export async function signOutFromSupabase(): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.auth.signOut();
  } catch {
    // ignore network errors on sign out
  }
}

export async function getActiveSupabaseProfile(): Promise<AthleteProfile | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return null;

    // Preserve admin role strictly only if user_roles confirms it server-side
    const { data: roleRow } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .maybeSingle();
    const mapped = mapDbRoleToAppRole(roleRow?.role);
    const built = await buildProfileFromUser(user, mapped === 'admin' ? 'admin' : 'athlete');
    return built.profile ?? null;
  } catch {
    return null;
  }
}

export interface SupabaseHealthStatus {
  configured: boolean;
  reachable: boolean;
  schemaReady: boolean;
  detail: string;
}

/**
 * Lightweight, privacy-safe connectivity probe against the public lesson_catalog table.
 * Never exposes keys, tokens, or private user rows.
 */
export async function checkSupabaseHealth(): Promise<SupabaseHealthStatus> {
  if (!supabase) {
    return {
      configured: false,
      reachable: false,
      schemaReady: false,
      detail: 'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env.local',
    };
  }

  try {
    const { error } = await supabase.from('lesson_catalog').select('lesson_id').limit(1);
    if (!error) {
      return {
        configured: true,
        reachable: true,
        schemaReady: true,
        detail: 'Connected to Supabase (RLS schema ready)',
      };
    }
    const msg = error.message || '';
    const missingTable =
      error.code === '42P01' ||
      error.code === 'PGRST205' ||
      msg.toLowerCase().includes('lesson_catalog');
    if (missingTable) {
      return {
        configured: true,
        reachable: true,
        schemaReady: false,
        detail: 'Supabase reachable — run SQL migration 20261220_0001_thiran_core_rls.sql in SQL Editor',
      };
    }
    return {
      configured: true,
      reachable: true,
      schemaReady: false,
      detail: `Supabase responded (${error.code ?? 'error'}): check RLS policies`,
    };
  } catch {
    return {
      configured: true,
      reachable: false,
      schemaReady: false,
      detail: 'Supabase unreachable (offline mode active)',
    };
  }
}

/**
 * Attaches the optional live Supabase sync adapter to window.__THIRAN_DB_ADAPTER__.
 * Only syncs numeric score summaries when an authenticated Supabase user session exists.
 * Raw camera video NEVER leaves the device.
 */
export function registerSupabaseDbAdapter(): void {
  if (typeof window === 'undefined' || !supabase) return;

  window.__THIRAN_DB_ADAPTER__ = {
    async syncProfile(profile: AthleteProfile) {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return; // Guests remain strictly local
      await supabase.from('profiles').upsert({
        id: data.user.id,
        display_name: profile.name.slice(0, 80),
        district: profile.district.slice(0, 80),
        updated_at: new Date().toISOString(),
      });
    },
    async syncResult(record: StrictResultRecord) {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return; // Guests remain strictly local
      await supabase.from('assessment_sessions').insert({
        owner_id: data.user.id,
        protocol_id: record.protocolId,
        protocol_version: '1.2.0-experimental',
        sport_id: record.sportId,
        rule_mode: record.ruleMode,
        valid_reps: record.validReps,
        invalid_reps: record.invalidReps,
        unassessable_count: record.unassessableCount,
        duration_ms: Math.round(record.durationMs),
        idempotency_key: record.id,
      });
    },
  };
}
