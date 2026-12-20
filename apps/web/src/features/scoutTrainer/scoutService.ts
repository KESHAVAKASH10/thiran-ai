import type { AssessmentRuleMode, AthleteProfile, StrictResultRecord } from '@thiran/contracts';
import { computeAthleteCardStats } from '@/adapters/databaseAdapter';
import { supabase } from '@/adapters/supabaseClient';

export type VerifiedTier = 'verified' | 'developing' | 'new';
export type ApplicationStatus = 'applied' | 'shortlisted' | 'invited' | 'declined';
export type InvitationStatus = 'pending' | 'accepted' | 'declined';

export interface TrialOpportunity {
  id: string;
  createdBy: string;
  title: string;
  sportId: string;
  district: string;
  venue: string;
  destination: string;
  trialDate: string | null;
  skillFocus: string;
  description: string;
  minStrictReps: number;
  status: 'open' | 'closed';
  createdAt: string;
}

export interface OpportunityApplication {
  id: string;
  opportunityId: string;
  athleteId: string;
  athleteName: string;
  district: string;
  cardOverall: number | null;
  strictReps: number;
  formRatio: number;
  sessionsCount: number;
  credibilityScore: number;
  verifiedTier: VerifiedTier;
  note: string;
  contactNote: string | null;
  guardianConsent: boolean;
  status: ApplicationStatus;
  createdAt: string;
}

export interface TrialInvitation {
  id: string;
  senderId: string;
  athleteId: string | null;
  targetDistrict: string;
  sportId: string;
  title: string;
  message: string;
  venue: string;
  destination: string;
  trialDate: string | null;
  status: InvitationStatus;
  guardianConsent: boolean;
  contactNote: string | null;
  createdAt: string;
}

export interface CustomCourseStep {
  id: string;
  sportId: string;
  protocolId: string;
  label: string;
  goalReps: number;
  sets: number;
  ruleMode: AssessmentRuleMode;
  notes: string;
  needsVideoReview?: boolean;
}

export interface CustomCourse {
  id: string;
  ownerId: string;
  title: string;
  sportId: string;
  difficulty: 'beginner' | 'advanced' | 'custom';
  coachNote: string;
  shareCode: string;
  isShared: boolean;
  steps: CustomCourseStep[];
  createdAt: string;
  updatedAt: string;
}

export interface CredibilitySummary {
  cardOverall: number | null;
  strictReps: number;
  formRatio: number;
  sessionsCount: number;
  credibilityScore: number;
  verifiedTier: VerifiedTier;
}

export function computeCredibilityProfile(
  athlete: AthleteProfile,
  results: StrictResultRecord[]
): CredibilitySummary {
  const realResults = results.filter((r) => !r.isSample);
  const stats = computeAthleteCardStats(athlete, realResults);
  const mine = realResults.filter(
    (r) =>
      r.athleteId === athlete.id ||
      (athlete.role === 'athlete' &&
        r.athleteName === athlete.name &&
        r.district === athlete.district)
  );
  const totalAttempts = mine.reduce((s, r) => s + r.validReps + r.invalidReps, 0);
  const formRatio =
    totalAttempts > 0 ? Math.round((stats.totalValidReps / totalAttempts) * 100) : 0;

  if (mine.length === 0) {
    return {
      cardOverall: null,
      strictReps: 0,
      formRatio: 0,
      sessionsCount: 0,
      credibilityScore: 0,
      verifiedTier: 'new',
    };
  }

  const overall = stats.overall ?? 0;
  const strictScore = Math.min(100, stats.strictReps * 3);
  const consistencyScore = Math.min(100, mine.length * 20);
  const credibilityScore = Math.max(
    0,
    Math.min(100, Math.round(overall * 0.4 + formRatio * 0.3 + strictScore * 0.2 + consistencyScore * 0.1))
  );

  const verifiedTier: VerifiedTier =
    stats.hasPersonalStrict && formRatio >= 70 ? 'verified' : 'developing';

  return {
    cardOverall: stats.overall,
    strictReps: stats.strictReps,
    formRatio,
    sessionsCount: mine.length,
    credibilityScore,
    verifiedTier,
  };
}

export function generateShareCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'TH-';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function buildTrialInviteWhatsAppUrl(params: {
  title: string;
  sportLabel: string;
  district: string;
  venue: string;
  destination: string;
  trialDate: string | null;
  message: string;
}): string {
  const lines = [
    `Thiran AI Trial Invitation`,
    `Trial: ${params.title}`,
    `Sport: ${params.sportLabel}`,
    `District: ${params.district}`,
    `Venue: ${params.venue}`,
  ];
  if (params.destination) lines.push(`Destination / Directions: ${params.destination}`);
  if (params.trialDate) lines.push(`Date: ${new Date(params.trialDate).toLocaleString()}`);
  lines.push('', params.message);
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildCourseShareWhatsAppUrl(course: CustomCourse): string {
  const stepLines = course.steps
    .map((s, idx) => `${idx + 1}. ${s.label} — ${s.sets}x${s.goalReps} reps (${s.ruleMode})`)
    .join('\n');
  const text = [
    `Thiran AI Practice Course: ${course.title}`,
    `Share Code: ${course.shareCode}`,
    course.coachNote ? `Coach Note: ${course.coachNote}` : '',
    '',
    stepLines,
    '',
    'Open Thiran AI -> Trainer & Courses -> Import by Code.',
  ]
    .filter(Boolean)
    .join('\n');
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

// ---------- Live Real-Data-Only Admin/Scout Roster (NEVER includes sample rows) ----------
export async function fetchRealScoutRoster(): Promise<{
  athletes: AthleteProfile[];
  results: StrictResultRecord[];
  schemaPending: boolean;
  error?: string;
}> {
  if (!supabase) {
    return { athletes: [], results: [], schemaPending: true, error: 'Supabase is not configured.' };
  }
  const [{ data: profiles, error: pErr }, { data: sessions, error: sErr }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, display_name, district, created_at')
      .order('created_at', { ascending: false }),
    supabase
      .from('assessment_sessions')
      .select(
        'id, owner_id, protocol_id, sport_id, rule_mode, valid_reps, invalid_reps, unassessable_count, duration_ms, created_at'
      )
      .order('created_at', { ascending: false }),
  ]);

  if (pErr || sErr) {
    const code = pErr?.code ?? sErr?.code;
    const msg = pErr?.message ?? sErr?.message ?? 'Unable to load real roster.';
    return {
      athletes: [],
      results: [],
      schemaPending: code === '42P01' || code === 'PGRST205',
      error: msg,
    };
  }

  const profileMap = new Map<string, AthleteProfile>();
  const athletes: AthleteProfile[] = (profiles ?? []).map((row) => {
    const p: AthleteProfile = {
      id: row.id,
      role: 'athlete',
      name: row.display_name || 'Athlete',
      district: row.district || 'Unassigned',
      preferredSports: [],
      createdAt: row.created_at || new Date().toISOString(),
      isSample: false,
    };
    profileMap.set(p.id, p);
    return p;
  });

  const results: StrictResultRecord[] = (sessions ?? []).map((s) => {
    const owner = profileMap.get(s.owner_id);
    return {
      id: s.id,
      athleteId: s.owner_id,
      athleteName: owner?.name || 'Registered Athlete',
      district: owner?.district || 'Unassigned',
      sportId: s.sport_id,
      protocolId: s.protocol_id,
      ruleMode: s.rule_mode === 'strict' ? 'strict' : 'practice',
      validReps: s.valid_reps ?? 0,
      invalidReps: s.invalid_reps ?? 0,
      unassessableCount: s.unassessable_count ?? 0,
      durationMs: s.duration_ms ?? 0,
      mistakesCount: s.invalid_reps ?? 0,
      createdAt: s.created_at || new Date().toISOString(),
      isSample: false,
    };
  });

  return { athletes, results, schemaPending: false };
}

function isMissingTableError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    /could not find the table/i.test(err.message ?? '')
  );
}

// ---------- Opportunities ----------
export async function listOpportunities(): Promise<{
  items: TrialOpportunity[];
  schemaPending: boolean;
  error?: string;
}> {
  if (!supabase) return { items: [], schemaPending: true, error: 'Supabase not configured.' };
  const { data, error } = await supabase
    .from('opportunities')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) {
    return { items: [], schemaPending: isMissingTableError(error), error: error.message };
  }
  const items: TrialOpportunity[] = (data ?? []).map((row) => ({
    id: row.id,
    createdBy: row.created_by,
    title: row.title,
    sportId: row.sport_id,
    district: row.district,
    venue: row.venue,
    destination: row.destination || '',
    trialDate: row.trial_date ?? null,
    skillFocus: row.skill_focus || '',
    description: row.description || '',
    minStrictReps: row.min_strict_reps ?? 0,
    status: row.status === 'closed' ? 'closed' : 'open',
    createdAt: row.created_at,
  }));
  return { items, schemaPending: false };
}

export async function createOpportunity(input: {
  title: string;
  sportId: string;
  district: string;
  venue: string;
  destination: string;
  trialDate: string | null;
  skillFocus: string;
  description: string;
  minStrictReps: number;
}): Promise<{ ok: boolean; item?: TrialOpportunity; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase not configured.' };
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes.user) return { ok: false, error: 'Sign in as Admin / Scout first.' };

  const { data, error } = await supabase
    .from('opportunities')
    .insert({
      created_by: userRes.user.id,
      title: input.title.trim(),
      sport_id: input.sportId,
      district: input.district.trim(),
      venue: input.venue.trim(),
      destination: input.destination.trim(),
      trial_date: input.trialDate || null,
      skill_focus: input.skillFocus.trim(),
      description: input.description.trim(),
      min_strict_reps: Math.max(0, Math.round(input.minStrictReps)),
      status: 'open',
    })
    .select()
    .single();

  if (error || !data) return { ok: false, error: error?.message ?? 'Failed to post trial.' };
  return {
    ok: true,
    item: {
      id: data.id,
      createdBy: data.created_by,
      title: data.title,
      sportId: data.sport_id,
      district: data.district,
      venue: data.venue,
      destination: data.destination || '',
      trialDate: data.trial_date ?? null,
      skillFocus: data.skill_focus || '',
      description: data.description || '',
      minStrictReps: data.min_strict_reps ?? 0,
      status: 'open',
      createdAt: data.created_at,
    },
  };
}

// ---------- Applications ----------
export async function listApplications(opportunityId?: string): Promise<{
  items: OpportunityApplication[];
  schemaPending: boolean;
  error?: string;
}> {
  if (!supabase) return { items: [], schemaPending: true };
  let q = supabase
    .from('opportunity_applications')
    .select('*')
    .order('credibility_score', { ascending: false })
    .order('strict_reps', { ascending: false });
  if (opportunityId) q = q.eq('opportunity_id', opportunityId);
  const { data, error } = await q;
  if (error) {
    return { items: [], schemaPending: isMissingTableError(error), error: error.message };
  }
  const items: OpportunityApplication[] = (data ?? []).map((r) => ({
    id: r.id,
    opportunityId: r.opportunity_id,
    athleteId: r.athlete_id,
    athleteName: r.athlete_name,
    district: r.district || 'Unassigned',
    cardOverall: r.card_overall ?? null,
    strictReps: r.strict_reps ?? 0,
    formRatio: r.form_ratio ?? 0,
    sessionsCount: r.sessions_count ?? 0,
    credibilityScore: r.credibility_score ?? 0,
    verifiedTier:
      r.verified_tier === 'verified' || r.verified_tier === 'developing'
        ? r.verified_tier
        : 'new',
    note: r.note || '',
    contactNote: r.contact_note ?? null,
    guardianConsent: Boolean(r.guardian_consent),
    status: r.status ?? 'applied',
    createdAt: r.created_at,
  }));
  return { items, schemaPending: false };
}

export async function applyToOpportunity(input: {
  opportunityId: string;
  athlete: AthleteProfile;
  credibility: CredibilitySummary;
  note: string;
  contactNote: string;
  guardianConsent: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase not configured.' };
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes.user) return { ok: false, error: 'Please sign in with a registered Athlete account to apply.' };
  if (!input.guardianConsent) {
    return { ok: false, error: 'Please confirm player/guardian consent before sharing your profile with a Scout.' };
  }

  const { error } = await supabase.from('opportunity_applications').insert({
    opportunity_id: input.opportunityId,
    athlete_id: userRes.user.id,
    athlete_name: input.athlete.name.slice(0, 80),
    district: (input.athlete.district || 'Unassigned').slice(0, 80),
    card_overall: input.credibility.cardOverall,
    strict_reps: input.credibility.strictReps,
    form_ratio: input.credibility.formRatio,
    sessions_count: input.credibility.sessionsCount,
    credibility_score: input.credibility.credibilityScore,
    verified_tier: input.credibility.verifiedTier,
    note: input.note.trim().slice(0, 300),
    contact_note: input.contactNote.trim() ? input.contactNote.trim().slice(0, 140) : null,
    guardian_consent: true,
    status: 'applied',
  });
  if (error) {
    if (error.code === '23505') return { ok: false, error: 'You have already applied for this trial.' };
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function updateApplicationStatus(
  applicationId: string,
  status: ApplicationStatus
): Promise<{ ok: boolean; status?: ApplicationStatus; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase not configured.' };
  const { data, error } = await supabase
    .from('opportunity_applications')
    .update({ status })
    .eq('id', applicationId)
    .select('id, status')
    .maybeSingle();

  if (error) {
    return { ok: false, error: error.message };
  }
  if (!data) {
    return {
      ok: false,
      error:
        'Decline/update was blocked by database permissions (0 rows updated). Verify you are signed in as Admin / Scout and migration 20261220_0002_scout_trainer_courses.sql is applied.',
    };
  }
  return { ok: true, status: data.status as ApplicationStatus };
}

// ---------- Trial Invitations (In-App Inbox + WhatsApp) ----------
export async function listTrialInvitations(): Promise<{
  items: TrialInvitation[];
  schemaPending: boolean;
  error?: string;
}> {
  if (!supabase) return { items: [], schemaPending: true };
  const { data, error } = await supabase
    .from('trial_invitations')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) {
    return { items: [], schemaPending: isMissingTableError(error), error: error.message };
  }
  const items: TrialInvitation[] = (data ?? []).map((r) => ({
    id: r.id,
    senderId: r.sender_id,
    athleteId: r.athlete_id ?? null,
    targetDistrict: r.target_district || 'All Districts',
    sportId: r.sport_id,
    title: r.title,
    message: r.message,
    venue: r.venue,
    destination: r.destination || '',
    trialDate: r.trial_date ?? null,
    status: r.status ?? 'pending',
    guardianConsent: Boolean(r.guardian_consent),
    contactNote: r.contact_note ?? null,
    createdAt: r.created_at,
  }));
  return { items, schemaPending: false };
}

export async function sendTrialInvitation(input: {
  athleteId: string | null;
  targetDistrict: string;
  sportId: string;
  title: string;
  message: string;
  venue: string;
  destination: string;
  trialDate: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase not configured.' };
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes.user) return { ok: false, error: 'Sign in as Admin / Scout first.' };
  const { error } = await supabase.from('trial_invitations').insert({
    sender_id: userRes.user.id,
    athlete_id: input.athleteId,
    target_district: input.targetDistrict.trim() || 'All Districts',
    sport_id: input.sportId,
    title: input.title.trim(),
    message: input.message.trim(),
    venue: input.venue.trim(),
    destination: input.destination.trim(),
    trial_date: input.trialDate || null,
    status: 'pending',
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function respondToTrialInvitation(params: {
  invitationId: string;
  status: 'accepted' | 'declined';
  guardianConsent: boolean;
  contactNote: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase not configured.' };
  const { error } = await supabase
    .from('trial_invitations')
    .update({
      status: params.status,
      guardian_consent: params.status === 'accepted' ? params.guardianConsent : false,
      contact_note:
        params.status === 'accepted' && params.contactNote.trim()
          ? params.contactNote.trim().slice(0, 140)
          : null,
    })
    .eq('id', params.invitationId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

// ---------- Custom Practice Courses (Supabase + Offline Local Fallback) ----------
const LOCAL_COURSES_KEY = 'thiran.custom.courses.v1';

function readLocalCourses(): CustomCourse[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_COURSES_KEY);
    return raw ? (JSON.parse(raw) as CustomCourse[]) : [];
  } catch {
    return [];
  }
}

function writeLocalCourses(items: CustomCourse[]): void {
  try {
    window.localStorage.setItem(LOCAL_COURSES_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export async function listCustomCourses(ownerId: string): Promise<CustomCourse[]> {
  if (supabase) {
    const { data: userRes } = await supabase.auth.getUser();
    if (userRes.user) {
      const { data, error } = await supabase
        .from('custom_courses')
        .select('*')
        .eq('owner_id', userRes.user.id)
        .order('updated_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        return data.map((row) => ({
          id: row.id,
          ownerId: row.owner_id,
          title: row.title,
          sportId: row.sport_id,
          difficulty: row.difficulty ?? 'custom',
          coachNote: row.coach_note || '',
          shareCode: row.share_code,
          isShared: Boolean(row.is_shared),
          steps: Array.isArray(row.steps_json) ? (row.steps_json as CustomCourseStep[]) : [],
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        }));
      }
    }
  }
  return readLocalCourses().filter((c) => c.ownerId === ownerId || ownerId === 'guest-local');
}

export async function saveCustomCourse(input: {
  ownerId: string;
  title: string;
  sportId: string;
  difficulty: 'beginner' | 'advanced' | 'custom';
  coachNote: string;
  isShared: boolean;
  steps: CustomCourseStep[];
}): Promise<{ ok: boolean; course?: CustomCourse; syncedRemote: boolean; error?: string }> {
  const shareCode = generateShareCode();
  const now = new Date().toISOString();

  if (supabase) {
    const { data: userRes } = await supabase.auth.getUser();
    if (userRes.user) {
      const { data, error } = await supabase
        .from('custom_courses')
        .insert({
          owner_id: userRes.user.id,
          title: input.title.trim().slice(0, 100),
          sport_id: input.sportId,
          difficulty: input.difficulty,
          coach_note: input.coachNote.trim().slice(0, 300),
          share_code: shareCode,
          is_shared: input.isShared,
          steps_json: input.steps,
        })
        .select()
        .single();
      if (!error && data) {
        return {
          ok: true,
          syncedRemote: true,
          course: {
            id: data.id,
            ownerId: data.owner_id,
            title: data.title,
            sportId: data.sport_id,
            difficulty: data.difficulty,
            coachNote: data.coach_note || '',
            shareCode: data.share_code,
            isShared: Boolean(data.is_shared),
            steps: input.steps,
            createdAt: data.created_at,
            updatedAt: data.updated_at,
          },
        };
      }
    }
  }

  // Safe local offline persistence for guests or before migration 0002 is run
  const localCourse: CustomCourse = {
    id: `local-course-${Date.now()}`,
    ownerId: input.ownerId,
    title: input.title.trim().slice(0, 100),
    sportId: input.sportId,
    difficulty: input.difficulty,
    coachNote: input.coachNote.trim().slice(0, 300),
    shareCode,
    isShared: input.isShared,
    steps: input.steps,
    createdAt: now,
    updatedAt: now,
  };
  writeLocalCourses([localCourse, ...readLocalCourses()]);
  return { ok: true, course: localCourse, syncedRemote: false };
}

export async function importCourseByShareCode(
  code: string,
  ownerId: string
): Promise<{ ok: boolean; course?: CustomCourse; error?: string }> {
  const clean = code.trim().toUpperCase();
  if (!clean) return { ok: false, error: 'Enter a share code (e.g., TH-A1B2C3).' };

  if (supabase) {
    const { data } = await supabase
      .from('custom_courses')
      .select('*')
      .eq('share_code', clean)
      .eq('is_shared', true)
      .maybeSingle();
    if (data) {
      return saveCustomCourse({
        ownerId,
        title: `${data.title} (Imported)`,
        sportId: data.sport_id,
        difficulty: data.difficulty ?? 'custom',
        coachNote: data.coach_note || '',
        isShared: false,
        steps: Array.isArray(data.steps_json) ? (data.steps_json as CustomCourseStep[]) : [],
      });
    }
  }

  const localMatch = readLocalCourses().find((c) => c.shareCode.toUpperCase() === clean);
  if (!localMatch) {
    return { ok: false, error: `No shared course found for code "${clean}".` };
  }
  return saveCustomCourse({
    ownerId,
    title: `${localMatch.title} (Imported)`,
    sportId: localMatch.sportId,
    difficulty: localMatch.difficulty,
    coachNote: localMatch.coachNote,
    isShared: false,
    steps: localMatch.steps,
  });
}

export async function deleteCustomCourse(courseId: string): Promise<void> {
  if (supabase && !courseId.startsWith('local-course-')) {
    await supabase.from('custom_courses').delete().eq('id', courseId);
  }
  writeLocalCourses(readLocalCourses().filter((c) => c.id !== courseId));
}
