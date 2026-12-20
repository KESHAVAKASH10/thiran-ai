-- THIRAN AI — Member 4 Core Infrastructure Schema & Deny-by-Default RLS
-- Target: Supabase PostgreSQL 15+ (pgcrypto enabled by default on Supabase)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Minimal profile (no raw video or unnecessary minor PII)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 80),
  district TEXT NOT NULL DEFAULT '' CHECK (char_length(district) <= 80),
  is_minor BOOLEAN NOT NULL DEFAULT TRUE,
  guardian_approved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Server-managed roles (users CANNOT self-promote!)
CREATE TABLE IF NOT EXISTS user_roles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('learner', 'coach', 'institution_admin', 'platform_admin')),
  assigned_by UUID REFERENCES auth.users(id),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Private assessment summaries (numeric scores only; no raw video)
CREATE TABLE IF NOT EXISTS assessment_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  protocol_id TEXT NOT NULL,
  protocol_version TEXT NOT NULL,
  sport_id TEXT NOT NULL,
  rule_mode TEXT NOT NULL CHECK (rule_mode IN ('practice', 'strict')),
  valid_reps INTEGER NOT NULL DEFAULT 0 CHECK (valid_reps >= 0),
  invalid_reps INTEGER NOT NULL DEFAULT 0 CHECK (invalid_reps >= 0),
  unassessable_count INTEGER NOT NULL DEFAULT 0 CHECK (unassessable_count >= 0),
  duration_ms INTEGER NOT NULL DEFAULT 0 CHECK (duration_ms >= 0),
  idempotency_key TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Optional authorized movement evidence
CREATE TABLE IF NOT EXISTS movement_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES assessment_sessions(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL,
  reason_code TEXT NOT NULL,
  timestamp_ms INTEGER NOT NULL CHECK (timestamp_ms >= 0),
  summary_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, event_id)
);

-- 5. Member 5 private learning progress & knowledge-check history
CREATE TABLE IF NOT EXISTS learning_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL,
  lesson_version TEXT NOT NULL,
  current_step_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('not_started', 'in_progress', 'completed')),
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, lesson_id, lesson_version)
);

CREATE TABLE IF NOT EXISTS knowledge_check_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL,
  question_id TEXT NOT NULL,
  selected_option_id TEXT NOT NULL,
  correct BOOLEAN NOT NULL,
  idempotency_key TEXT UNIQUE NOT NULL,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Versioned consent records
CREATE TABLE IF NOT EXISTS consent_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (
    purpose IN ('assessment-storage', 'evidence-storage', 'coach-sharing', 'cloud-sync', 'diagnostics')
  ),
  resource_id TEXT,
  policy_version TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('granted', 'revoked')),
  granted_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Restricted, time-limited, revocable coach sharing grants
CREATE TABLE IF NOT EXISTS sharing_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  resource_id UUID NOT NULL REFERENCES assessment_sessions(id) ON DELETE CASCADE,
  resource_type TEXT NOT NULL CHECK (resource_type IN ('assessment-summary', 'movement-evidence')),
  permissions TEXT[] NOT NULL CHECK (array_length(permissions, 1) >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  CHECK (expires_at > created_at AND expires_at <= created_at + INTERVAL '90 days')
);

-- 8. Single-use QR session transfer tokens (stores SHA-256 hash ONLY)
CREATE TABLE IF NOT EXISTS session_transfer_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash TEXT UNIQUE NOT NULL,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  resource_id UUID NOT NULL REFERENCES assessment_sessions(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  redeemed_at TIMESTAMPTZ,
  redeemed_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Privacy-safe audit events (append-only for ordinary users)
CREATE TABLE IF NOT EXISTS audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource_id TEXT,
  outcome TEXT NOT NULL CHECK (outcome IN ('ok', 'denied', 'error')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Deletion requests (DPDP Act 2023 workflow)
CREATE TABLE IF NOT EXISTS deletion_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK (scope IN ('assessment', 'learning', 'account')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Public lesson catalog & version metadata
CREATE TABLE IF NOT EXISTS lesson_catalog (
  lesson_id TEXT PRIMARY KEY,
  version TEXT NOT NULL,
  review_status TEXT NOT NULL CHECK (review_status IN ('draft', 'sample', 'coach-reviewed')),
  audio_status TEXT NOT NULL CHECK (audio_status IN ('studio-pending', 'studio-available')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Helper: check active, unrevoked, unexpired sharing grant
CREATE OR REPLACE FUNCTION has_active_sharing_grant(
  target_resource UUID,
  required_perm TEXT
) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM sharing_grants g
    WHERE g.resource_id = target_resource
      AND g.recipient_id = auth.uid()
      AND g.revoked_at IS NULL
      AND g.expires_at > NOW()
      AND required_perm = ANY (g.permissions)
  );
$$;

-- Enable Row-Level Security on EVERY sensitive table (Deny-by-default)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessment_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE movement_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE learning_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_check_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE consent_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE sharing_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_transfer_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE deletion_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE lesson_catalog ENABLE ROW LEVEL SECURITY;

-- Owner-only policies: profiles
CREATE POLICY "profiles_select_own" ON profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "profiles_insert_own" ON profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Server-managed roles: read own role only; ZERO write access for authenticated clients
CREATE POLICY "user_roles_select_own" ON user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Learning progress: owner-only CRUD
CREATE POLICY "lp_select_own" ON learning_progress FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "lp_insert_own" ON learning_progress FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "lp_update_own" ON learning_progress FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "lp_delete_own" ON learning_progress FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Knowledge check attempts: owner-only
CREATE POLICY "kca_select_own" ON knowledge_check_attempts FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "kca_insert_own" ON knowledge_check_attempts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "kca_delete_own" ON knowledge_check_attempts FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Assessment sessions: owner CRUD + explicit grant read-only
CREATE POLICY "as_select_own_or_granted" ON assessment_sessions FOR SELECT TO authenticated
  USING (auth.uid() = owner_id OR has_active_sharing_grant(id, 'read-summary'));
CREATE POLICY "as_insert_own" ON assessment_sessions FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "as_delete_own" ON assessment_sessions FOR DELETE TO authenticated USING (auth.uid() = owner_id);

-- Movement evidence: owner + explicit evidence grant read-only
CREATE POLICY "me_select_own_or_granted" ON movement_evidence FOR SELECT TO authenticated
  USING (auth.uid() = owner_id OR has_active_sharing_grant(session_id, 'read-evidence'));
CREATE POLICY "me_insert_own" ON movement_evidence FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "me_delete_own" ON movement_evidence FOR DELETE TO authenticated USING (auth.uid() = owner_id);

-- Consent & sharing grants: owner manages, recipient may read active grants
CREATE POLICY "consent_owner_all" ON consent_records FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "grants_select_owner_or_recipient" ON sharing_grants FOR SELECT TO authenticated
  USING (auth.uid() = owner_id OR (auth.uid() = recipient_id AND revoked_at IS NULL AND expires_at > NOW()));
CREATE POLICY "grants_insert_owner" ON sharing_grants FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "grants_update_owner" ON sharing_grants FOR UPDATE TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "grants_delete_owner" ON sharing_grants FOR DELETE TO authenticated USING (auth.uid() = owner_id);

-- Transfer tokens: owner creates; redemption occurs strictly through atomic RPC
CREATE POLICY "tokens_owner_select" ON session_transfer_tokens FOR SELECT TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "tokens_owner_insert" ON session_transfer_tokens FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);

-- Audit events: read own only; no client update/delete
CREATE POLICY "audit_select_own" ON audit_events FOR SELECT TO authenticated USING (auth.uid() = actor_id);
CREATE POLICY "audit_insert_self" ON audit_events FOR INSERT TO authenticated WITH CHECK (auth.uid() = actor_id);

-- Deletion requests: owner-only
CREATE POLICY "del_owner_all" ON deletion_requests FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Public lesson catalog: read-only for everyone (published sample or coach-reviewed)
CREATE POLICY "catalog_public_read" ON lesson_catalog FOR SELECT TO anon, authenticated
  USING (review_status IN ('sample', 'coach-reviewed'));

CREATE INDEX IF NOT EXISTS idx_as_owner_created ON assessment_sessions (owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_lp_user_lesson ON learning_progress (user_id, lesson_id);
CREATE INDEX IF NOT EXISTS idx_grants_recipient ON sharing_grants (recipient_id, resource_id, expires_at);
CREATE INDEX IF NOT EXISTS idx_audit_actor_time ON audit_events (actor_id, created_at DESC);
