-- THIRAN AI — Scout / Admin Portal, Trial Outreach & Custom Practice Courses
-- Additive migration (safe to run once after 20261220_0001_thiran_core_rls.sql)

-- Helper: returns TRUE only for server-verified Admin / Scout accounts
CREATE OR REPLACE FUNCTION public.is_admin_or_scout()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role IN ('platform_admin', 'institution_admin')
  );
$$;

-- Allow Admin / Scout to read real athlete profiles & numeric assessment summaries (NO raw video)
DROP POLICY IF EXISTS "profiles_select_admin_scout" ON public.profiles;
CREATE POLICY "profiles_select_admin_scout" ON public.profiles
  FOR SELECT TO authenticated
  USING (public.is_admin_or_scout());

DROP POLICY IF EXISTS "as_select_admin_scout" ON public.assessment_sessions;
CREATE POLICY "as_select_admin_scout" ON public.assessment_sessions
  FOR SELECT TO authenticated
  USING (public.is_admin_or_scout());

-- 1. Trial / Scouting Opportunities posted by Admin / Scout
CREATE TABLE IF NOT EXISTS public.opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  sport_id TEXT NOT NULL,
  district TEXT NOT NULL CHECK (char_length(district) BETWEEN 2 AND 80),
  venue TEXT NOT NULL CHECK (char_length(venue) BETWEEN 2 AND 140),
  destination TEXT NOT NULL DEFAULT '' CHECK (char_length(destination) <= 180),
  trial_date TIMESTAMPTZ,
  skill_focus TEXT NOT NULL DEFAULT '' CHECK (char_length(skill_focus) <= 160),
  description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 600),
  min_strict_reps INTEGER NOT NULL DEFAULT 0 CHECK (min_strict_reps >= 0),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Open Athlete Applications (anyone can apply; Admin / Scout ranks by credibility & score)
-- Contact note is NULL until athlete/guardian explicitly opts in to share it.
CREATE TABLE IF NOT EXISTS public.opportunity_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id UUID NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE,
  athlete_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  athlete_name TEXT NOT NULL CHECK (char_length(athlete_name) BETWEEN 1 AND 80),
  district TEXT NOT NULL DEFAULT '' CHECK (char_length(district) <= 80),
  card_overall INTEGER CHECK (card_overall IS NULL OR card_overall BETWEEN 0 AND 100),
  strict_reps INTEGER NOT NULL DEFAULT 0 CHECK (strict_reps >= 0),
  form_ratio INTEGER NOT NULL DEFAULT 0 CHECK (form_ratio BETWEEN 0 AND 100),
  sessions_count INTEGER NOT NULL DEFAULT 0 CHECK (sessions_count >= 0),
  credibility_score INTEGER NOT NULL DEFAULT 0 CHECK (credibility_score BETWEEN 0 AND 100),
  verified_tier TEXT NOT NULL DEFAULT 'new' CHECK (verified_tier IN ('verified', 'developing', 'new')),
  note TEXT NOT NULL DEFAULT '' CHECK (char_length(note) <= 300),
  contact_note TEXT CHECK (contact_note IS NULL OR char_length(contact_note) <= 140),
  guardian_consent BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'applied' CHECK (status IN ('applied', 'shortlisted', 'invited', 'declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (opportunity_id, athlete_id)
);

-- 3. Admin / Scout -> Player Trial Invitations & Announcements (in-app inbox + WhatsApp link)
CREATE TABLE IF NOT EXISTS public.trial_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  athlete_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  target_district TEXT NOT NULL DEFAULT 'All Districts' CHECK (char_length(target_district) <= 80),
  sport_id TEXT NOT NULL,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  message TEXT NOT NULL CHECK (char_length(message) BETWEEN 3 AND 500),
  venue TEXT NOT NULL CHECK (char_length(venue) BETWEEN 2 AND 140),
  destination TEXT NOT NULL DEFAULT '' CHECK (char_length(destination) <= 180),
  trial_date TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  guardian_consent BOOLEAN NOT NULL DEFAULT FALSE,
  contact_note TEXT CHECK (contact_note IS NULL OR char_length(contact_note) <= 140),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Custom Practice Courses (athlete, coach, or friend drill plans with share code)
CREATE TABLE IF NOT EXISTS public.custom_courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 2 AND 100),
  sport_id TEXT NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'custom' CHECK (difficulty IN ('beginner', 'advanced', 'custom')),
  coach_note TEXT NOT NULL DEFAULT '' CHECK (char_length(coach_note) <= 300),
  share_code TEXT UNIQUE NOT NULL,
  is_shared BOOLEAN NOT NULL DEFAULT FALSE,
  steps_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunity_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trial_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_courses ENABLE ROW LEVEL SECURITY;

-- Opportunities RLS
DROP POLICY IF EXISTS "opp_public_read" ON public.opportunities;
CREATE POLICY "opp_public_read" ON public.opportunities
  FOR SELECT TO anon, authenticated USING (status = 'open' OR public.is_admin_or_scout());
DROP POLICY IF EXISTS "opp_admin_write" ON public.opportunities;
CREATE POLICY "opp_admin_write" ON public.opportunities
  FOR ALL TO authenticated USING (public.is_admin_or_scout()) WITH CHECK (public.is_admin_or_scout());

-- Applications RLS
DROP POLICY IF EXISTS "app_select_own_or_admin" ON public.opportunity_applications;
CREATE POLICY "app_select_own_or_admin" ON public.opportunity_applications
  FOR SELECT TO authenticated USING (auth.uid() = athlete_id OR public.is_admin_or_scout());
DROP POLICY IF EXISTS "app_insert_own" ON public.opportunity_applications;
CREATE POLICY "app_insert_own" ON public.opportunity_applications
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = athlete_id);
DROP POLICY IF EXISTS "app_delete_own" ON public.opportunity_applications;
CREATE POLICY "app_delete_own" ON public.opportunity_applications
  FOR DELETE TO authenticated USING (auth.uid() = athlete_id);
DROP POLICY IF EXISTS "app_update_admin" ON public.opportunity_applications;
CREATE POLICY "app_update_admin" ON public.opportunity_applications
  FOR UPDATE TO authenticated USING (public.is_admin_or_scout()) WITH CHECK (public.is_admin_or_scout());

-- Trial invitations RLS
DROP POLICY IF EXISTS "inv_select_target_or_admin" ON public.trial_invitations;
CREATE POLICY "inv_select_target_or_admin" ON public.trial_invitations
  FOR SELECT TO authenticated
  USING (public.is_admin_or_scout() OR auth.uid() = athlete_id OR athlete_id IS NULL);
DROP POLICY IF EXISTS "inv_insert_admin" ON public.trial_invitations;
CREATE POLICY "inv_insert_admin" ON public.trial_invitations
  FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_scout());
DROP POLICY IF EXISTS "inv_update_target_or_admin" ON public.trial_invitations;
CREATE POLICY "inv_update_target_or_admin" ON public.trial_invitations
  FOR UPDATE TO authenticated
  USING (public.is_admin_or_scout() OR auth.uid() = athlete_id)
  WITH CHECK (public.is_admin_or_scout() OR auth.uid() = athlete_id);

-- Custom courses RLS
DROP POLICY IF EXISTS "course_select_own_or_shared" ON public.custom_courses;
CREATE POLICY "course_select_own_or_shared" ON public.custom_courses
  FOR SELECT TO authenticated USING (auth.uid() = owner_id OR is_shared = TRUE);
DROP POLICY IF EXISTS "course_owner_insert" ON public.custom_courses;
CREATE POLICY "course_owner_insert" ON public.custom_courses
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
DROP POLICY IF EXISTS "course_owner_update" ON public.custom_courses;
CREATE POLICY "course_owner_update" ON public.custom_courses
  FOR UPDATE TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
DROP POLICY IF EXISTS "course_owner_delete" ON public.custom_courses;
CREATE POLICY "course_owner_delete" ON public.custom_courses
  FOR DELETE TO authenticated USING (auth.uid() = owner_id);

CREATE INDEX IF NOT EXISTS idx_opp_status_district ON public.opportunities (status, district);
CREATE INDEX IF NOT EXISTS idx_app_opp_cred ON public.opportunity_applications (opportunity_id, credibility_score DESC);
CREATE INDEX IF NOT EXISTS idx_inv_athlete_status ON public.trial_invitations (athlete_id, status);
CREATE INDEX IF NOT EXISTS idx_course_owner ON public.custom_courses (owner_id, updated_at DESC);
