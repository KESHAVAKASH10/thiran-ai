# Thiran AI — Grassroots Sports Discovery & Movement Assessment

Monorepo containing the Thiran AI Member 1 public website and feature workspaces (`apps/web`) plus shared integration contracts (`packages/contracts`).

## Quick Start

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (default `http://127.0.0.1:5173`).

### Available Scripts

- `npm run dev` — Start the Vite development server for `apps/web`
- `npm run build` — Run TypeScript project build and production Vite bundle (`dist/`)
- `npm run typecheck` — Typecheck all TypeScript sources (`tsc -b --noEmit`)
- `npm run test` — Run Vitest component and integration tests
- `npm run test:e2e` — Run Playwright end-to-end tests against the production preview

## Route & Theme Map

Each route updates `data-theme` and semantic CSS custom properties (`--bg`, `--surface`, `--surface-elevated`, `--text`, `--text-muted`, `--border`, `--accent`, `--on-accent`, `--focus-ring`) while keeping the logo, primary navigation, and `EN / தமிழ்` language switcher anchored in the shared shell.

| Route | Theme ID | Palette Direction | Core Purpose |
| --- | --- | --- | --- |
| `/` | `home` | Warm paper `#F4F1E8`, ink `#101820`, terracotta `#A93617` | Editorial story, guest intent chooser, zero-permission Sample session, feature entrances, and privacy/access disclosures |
| `/discover` | `discover` | Forest `#102C24`, mint `#A8E6BC` | Interest-led sport deck/grid, 2D/3D Sports Discovery Arena, Smart Space Planner, and Sports Skill Map |
| `/assess` | `assess` | Midnight `#0B1324`, lime `#C6F36C` | Preview-first camera/sample assessment workspace with Quick/Guided modes, 12 session states, Pro evidence drawer, and on-demand 3D view |
| `/learn` | `learn` | Pale lavender `#F5F1FF`, violet `#5132A8` | Coach-reviewed lessons, 2D landmark demonstration playback, transcripts, Tamil/English cues, and related skills |
| `/progress` | `progress` | Warm cream `#FFF3E3`, burnt orange `#9D3E1B` | Private guest timeline, Skill Passport, and visual separation between Sample demonstrations and Personal sessions |

## Typed Adapter Interfaces (`packages/contracts` & `apps/web/src/adapters/`)

- **Member 2 — Vision Engine (`VisionEngineAdapter`)**:
  - `SampleVisionAdapter` (`src/adapters/sampleVisionAdapter.ts`): Zero-permission deterministic 2D landmark stream, timeline markers, and `EvidenceReceipt` for Home & Assess sample flows.
  - `LiveVisionAdapter` (`src/adapters/liveVisionAdapter.ts`, lazy-loaded on explicit user action): Wraps `navigator.mediaDevices.getUserMedia`, track interruption detection, explicit setup re-check before resume, and optional `window.__THIRAN_MEMBER2_ENGINE__` hook.
- **Member 3 — Interactive Visualization & Optional 3D Viewer (`src/components/visualization/`, `src/components/discover/`, `src/adapters/visualizationAdapter.ts`)**:
  - Shared `useMovementPlayback` controller, `MovementExplorer2D` (fitted-rect source-space landmark mapping & gap handling), `MotionTimeline`, and lazy-loaded `DigitalTwin3D`, `Arena3DCanvas`, and `SpacePlanner3DCanvas` (`frameloop="demand"`) with WebGL capability detection (`src/adapters/viewer3dAdapter.tsx`) and 2D fallback. See [docs/member3-handoff.md](docs/member3-handoff.md) for the full visualization contract and demo walkthrough.
- **Member 4 — Continuity, Consent & Storage (`SessionStorageAdapter` in `src/adapters/sessionStorageAdapter.ts`)**:
  - Persists preferences (`language`, `reducedMotion`, `lowPowerMode`, `audioCuesEnabled`), consent state, local session records (`source: 'sample' | 'personal'`), recoverable paused session snapshots, and Skill Passport summaries.
- **Member 5 — Catalog, Lessons & Translations (`ContentCatalogAdapter` in `src/adapters/contentCatalogAdapter.ts`, `src/i18n/`)**:
  - Team-curated example sports catalog, coach-reviewed lesson structures with `window.speechSynthesis` Tamil/English readout fallback, and `translateReasonCode()` with unknown-key fallback.

## Integration Status

- **Connected / Active**: Shared contracts, route theming, English & Tamil (`en` / `ta`) i18n, Home sample demonstration, Discover filters, Assess 12-state flow + camera permission handling, on-demand 3D WebGL stage with 2D fallback, and local browser persistence.
- **Pending Team Connections**: Remote Member 2 live inference model endpoint (camera framing runs locally; inference hook reports pending when absent), Member 4 cloud account sync, and Member 5 studio audio voiceover files (device speech synthesis fallback active).

## Asset Credits

- Custom editorial sports & exercise imagery (`apps/web/public/images/hero-camera-setup.jpg`, `hero-player-sprint.jpg`, `sport-*.jpg`, `exercise-pullup.jpg`, `exercise-vertical-jump.jpg`, `exercise-squat.svg`, `exercise-pushup.svg`) generated/authored for Thiran AI.
- 3D rendering by [Three.js](https://threejs.org/) (`three`) and [React Three Fiber](https://r3f.docs.pmnd.rs/) (`@react-three/fiber`).
- UI icons by [Lucide](https://lucide.dev/).
- Accessible primitives by [Radix UI](https://www.radix-ui.com/).
