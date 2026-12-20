# Member 5 — Sports Intelligence, Learning, Voice & QA

**Release:** Member 5 sample lesson pack — **Studio audio pending; interactive Tamil/English speech synthesis fallback enabled.**

## Architecture (`apps/web/src/features/member5/`)
- `protocolEngine.ts` — Zod-validated versioned protocols (`experimental` vs `coach-reviewed`), unknown-version rejection, localized `en-IN`/`ta-IN` Feedback Intelligence reason-code registry, and `analyzeCameraFraming` (ported from GitHub `feature/core-ai-detection`).
- `voiceEngine.ts` — Centralized singleton `ThiranVoiceEngine` with strict priority:
  1. Recorded studio audio (`HTMLAudioElement`)
  2. Compatible browser speech synthesis (`ta-IN` / `ta`, `en-IN` / `en` — **never silently switches Tamil to English**)
  3. Visible transcript fallback
  - Handles `voiceschanged`, deduplication/cooldown, pause on tab hide, stop on unmount/language change, speed/volume/mute/replay, zero external speech APIs.
- `lessonSchema.ts` & `sampleLessons.ts` — **12 Zod-validated bilingual lessons (`L001`–`L012`)** following **See → Understand → Explore → Remember** with **24 knowledge-check questions**, source references, `reviewStatus: "sample"`, `audioStatus: "studio-pending"`, and `offlineAvailable: true`.
- `skillGraph.ts` — Zod-validated **10 sports profiles + 12 movement concepts + 38 relationships**, searchable in Tamil and English, strictly interest-led (zero talent predictions).
- `learningIntelligence.ts` — Private local lesson progress, knowledge-check history, continue-learning & explainable deterministic recommendations, offline manifest, and explicit coach-evidence authorization checks.
- `SportsAcademyPanel.tsx` — Integrated into `/learn` using the dark yellow-and-red studio theme.

## Adding Studio Audio Later (No Player Changes Required)
1. Place recordings under `apps/web/public/audio/en-IN/<lessonId>-<stepId>.mp3` and `apps/web/public/audio/ta-IN/<lessonId>-<stepId>.mp3`.
2. Add `audioAssets: { 'en-IN': '/audio/en-IN/...mp3', 'ta-IN': '/audio/ta-IN/...mp3' }` to the corresponding step in `sampleLessons.ts` and update `audioStatus` to `'studio-available'`.
3. `ThiranVoiceEngine` automatically prioritizes recorded audio and still falls back cleanly to speech synthesis or transcript if a file fails to load.

## GitHub Branch Comparison Summary
- **`feature/core-ai-detection` (Python)**: Kept `@thiran/monofusion` (TypeScript, 100% client-side browser privacy, 24 modules, 209 passing tests) as our primary engine; ported the clean `CameraSetupAnalyzer` centering/cropping framing heuristic into `analyzeCameraFraming()`.
- **`feat/3d-viz-assets` (`skeleton3d.js` / `AthleteCard3D.jsx`)**: Kept our articulated 3D athletic mannequin (`DigitalTwin3D.tsx`) and crisp `ReportCard3DStage.tsx`; added optional status-tint feedback (`valid` / `rejected` / `uncertain` / `neutral`) inspired by `skeleton3d.js` to `DigitalTwin3D.tsx`.

## Known Limits & Dependencies
- Studio audio recordings are pending; Tamil speech synthesis depends on OS/browser installed voices.
- Browser speech synthesis is not guaranteed offline on every device.
- Multi-user coach authentication, guardian consent verification, and cloud sync depend on Member 4's production backend.
- Real-athlete validation of provisional exercise thresholds remains a team milestone.
