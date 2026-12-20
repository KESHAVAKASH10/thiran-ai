# Thiran AI — Security, Privacy & India DPDP Act 2023 Roadmap

> Saved from product requirements on 2026-12-20 for upcoming security implementation.

## Core Privacy Advantage (Already Designed Into Architecture)
- **Client-side pose processing**: MediaPipe runs directly in the browser (`@thiran/monofusion` + local WASM/model files in `apps/web/public/`). Raw video never leaves the athlete's device. Only numeric scores, timestamps, and integrity flags are stored/synced.
- **Score-only Offline IndexedDB**: `apps/web/src/adapters/offlineScoreDb.ts` persists **only numeric scores and assessment metadata** — never raw video blobs or camera frames.

## Planned Security Checklist

1. **Authentication**
   - Use **Supabase Auth** or **Firebase Auth** (free tiers available) instead of custom password auth.
   - Enforce **MFA (Multi-Factor Authentication)** for coaches and administrators.

2. **Session & Token Handling**
   - Store **short-lived tokens** in `httpOnly`, `Secure`, `SameSite` cookies.
   - Avoid storing auth tokens in `localStorage`.

3. **Transport & Security Headers**
   - Enforce **HTTPS** via Let's Encrypt (free).
   - Add **Content Security Policy (CSP)**, **HSTS**, and **`X-Content-Type-Options`** (using `helmet` middleware if running an Express API).

4. **Rate Limiting**
   - Apply **`express-rate-limit`** (or edge rate limits) on login, report, and score-upload endpoints.

5. **Edge Protection & WAF**
   - Use the **Cloudflare Free Plan** for DDoS protection and baseline WAF rules.

6. **Server-Side Input Validation**
   - Validate **every field server-side** using **Zod** (or equivalent schema validator). Never trust client-side checks alone.

7. **Dependency & Code Scanning**
   - Enable **GitHub Dependabot** and **CodeQL** (free for public repos).
   - Run **OWASP ZAP** (free) against staging before any live demo.

8. **Child Data Protection — India's Digital Personal Data Protection (DPDP) Act, 2023**
   - **Parental consent** workflow at onboarding for minors.
   - **Data minimisation**: store numeric scores/metrics only (no raw video unless explicit opt-in).
   - **Erase-my-data** self-service endpoint and UI flow.
   - **Encryption at rest** for all stored athlete profiles and scores.

## Status Note
- Current frontend uses local browser storage (`localStorage` + score-only `IndexedDB`) for demo/preview until Supabase/Firebase Auth and the validated backend API are wired into `window.__THIRAN_DB_ADAPTER__`.
