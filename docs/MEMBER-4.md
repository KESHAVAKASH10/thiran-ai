# Member 4 — Backend, Offline Infrastructure, Security & Deployment

**Release:** Thiran Core Infrastructure — Offline lesson caching, private learning progress, secure guest sessions, consent-based evidence sharing, strict authorization, session recovery, and restricted coach access enabled.

## Architecture & Data Flow
```mermaid
flowchart LR
  Cam["Device Camera"] -->|Local Memory Only| M2["MonoFusion Engine (Browser)"]
  M2 -->|Numeric Scores & Summaries| Vault["IndexedDB / Thiran Vault"]
  M5["Member 5 Lesson Pack (12 EN/TA)"] -->|Precache / SW| SW["Service Worker (PWA)"]
  Vault -->|Idempotent Sync Queue| Auth["Supabase Auth + PostgreSQL RLS"]
  Auth -->|Active Sharing Grant Only| Coach["Authorized Coach Review"]
```

- Raw camera footage **never leaves the device** by default.
- Privileged roles (`coach`, `institution_admin`, `platform_admin`) are **server-managed** in `user_roles` — clients cannot self-promote.

## Delivered Files
- **Database Migration & Deny-by-Default RLS:** [supabase/migrations/20261220_0001_thiran_core_rls.sql](file:///e:/Thrian/supabase/migrations/20261220_0001_thiran_core_rls.sql)
  - Tables: `profiles`, `user_roles`, `assessment_sessions`, `movement_evidence`, `learning_progress`, `knowledge_check_attempts`, `consent_records`, `sharing_grants`, `session_transfer_tokens`, `audit_events`, `deletion_requests`, `lesson_catalog`.
  - Helper `has_active_sharing_grant(resource_id, perm)` enforces unexpired, unrevoked, recipient-specific access.
- **Core Services:** [apps/web/src/features/member4/coreInfrastructure.ts](file:///e:/Thrian/apps/web/src/features/member4/coreInfrastructure.ts)
  - `assertRoleAssignmentAllowed`, `canAccessResource`, `validateCheckpointCompatibility`, `OfflineSyncQueue`, `TransferTokenService`, `endAndClearKioskSession`, `logAuditEvent`, `runSystemReadinessChecks`.
- **Live Readiness & Kiosk UI:** [SystemReadinessPanel.tsx](file:///e:/Thrian/apps/web/src/features/member4/SystemReadinessPanel.tsx) (mounted inside `/admin`).
- **Security Headers:** [apps/web/public/_headers](file:///e:/Thrian/apps/web/public/_headers) (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`, `HSTS`, MediaPipe-compatible `CSP`).
- **CI Pipeline:** [.github/workflows/ci.yml](file:///e:/Thrian/.github/workflows/ci.yml) (typecheck, web tests, monofusion tests, production build).

## Deployment & Free-Tier Limits
- **Frontend:** Cloudflare Pages (serves `apps/web/dist` and applies `public/_headers`).
- **Backend:** Supabase PostgreSQL + Auth (free tier suitable for prototypes/demos; apply migration SQL via `supabase db push` or SQL Editor).
- **Secrets:** Keep `SUPABASE_SERVICE_ROLE_KEY` strictly server-side; never expose in `VITE_*` browser variables.
- **Offline Demo Checklist:** Build (`npm run build`), serve over HTTPS or localhost, load once so `/sw.js` caches shell, disconnect network, verify `/learn` 12 lessons and knowledge checks still operate and persist locally.
- **Known Limits:** Live multi-user Supabase RLS enforcement requires connecting a live Supabase project and running `pgTAP` tests against it; application-level Kiosk mode does not replace OS kiosk lockdown.
