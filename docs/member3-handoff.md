# Thiran AI — Member 3 Interactive Visualization Handoff

## 1. Read-Only Visualization Contract (`packages/contracts/src/index.ts`)

Member 3 consumes read-only session payloads (`VisualizationSessionPayload`) via `adaptReceiptToVisualization()` (`apps/web/src/adapters/visualizationAdapter.ts`). Playback UI state (`currentTimeMs`, `playing`, `playbackRate`, `selectedEvidenceId`, `showOverlay`) stays strictly separated from Member 2 observation metrics, repetition counts, and confidence scores.

### Fields Consumed
- `sessionId`, `source`: `'sample' | 'live'`
- `durationMs`, `frames[]`: `timestampMs`, `sourceWidth`, `sourceHeight`, `landmarks[]` (`id`, `name`, `x`, `y`, `z`, `visibility`, `presence`, `coordinateSpace`, `provenance`), optional `worldLandmarks[]`
- `viewInfo`: `{ sourceWidth, sourceHeight, rotationDeg, mirrored, objectFit }`
- `calibration`: `{ unit, calibrated, referenceHeightMeters }`
- `evidenceMarkers[]`: `{ id, startMs, endMs, timestampMs, status, reasonCode, phaseKey, fallbackLabel, summaryKey, fallbackSummary, jointFocus }`
- `mediaUrl`, `mediaPermitted`

## 2. Team Handoff Notes

- **To Member 1**:
  - Reusable components: `MovementExplorer2D`, `MotionTimeline`, `DigitalTwin3D` (lazy-loaded on demand), `SportsDiscoveryArena`, `SmartSpacePlanner`, `SportsSkillMap`.
  - All components consume CSS theme variables (`--bg`, `--surface`, `--surface-elevated`, `--text`, `--text-muted`, `--border`, `--accent`, `--on-accent`, `--status-*`) and fall back cleanly to 2D if WebGL or `worldLandmarks` are unavailable.
- **To Member 2**:
  - Coordinate conventions: 2D `normalized_image` `[0..1]` top-left origin; 3D `world_meters` `+x` right, `+y` downward (inverted centrally to Three.js `+Y` up in `src/lib/worldTransform.ts`), `+z` away from camera.
  - Missing/occluded frames should report `visibility < 0.35` or `presence < 0.35` so `shouldDrawBone()` hides occluded segments cleanly and displays text notices.
- **To Member 4**:
  - Media playback runs only when `mediaPermitted` is true and `mediaUrl` is provided. Saved session persistence, user consent, and recovery stay inside `SessionStorageAdapter`.
- **To Member 5**:
  - Skill Map & Arena consume stable sport/skill/lesson IDs (`sprint`, `squat`, `pushup`, `pullup`, `vertical_jump`, `badminton`, `kabaddi`, `cricket`, `football`) and translation keys under `viz.*`, `discover.*`, `learn.*`, `protocols.*`, and `reasons.*`.

## 3. Asset Credits & Licenses

- **Neutral 2D/3D Skeletons, Court/Track/Field Diagrams, Floor Plans, and Squat/Push-Up Vector Art**: Original SVG/Three.js assets authored for Thiran AI (MIT / Project License).
- **Editorial Sports & Exercise Photography**: Custom-generated local assets in `apps/web/public/images/` (`hero-camera-setup.jpg`, `hero-player-sprint.jpg`, `sport-*.jpg`, `exercise-pullup.jpg`, `exercise-vertical-jump.jpg`).
- **3D Rendering**: `three` (MIT) and `@react-three/fiber` (MIT).
- **Icons**: `lucide-react` (ISC).

## 4. Short Demo Walkthrough

1. **Home Sample (`/`)**: Scroll to **See how Thiran works**. Switch between *Set up the camera*, *See the movement* (`MovementExplorer2D` + `MotionTimeline`), and *Review the evidence* (`Sample session — no camera required`). Verify zero 3D chunks download on `/`.
2. **Assess Workspace (`/assess?mode=sample&stage=evidence`)**: Select timeline markers or use keyboard arrows on the scrubber to seek and inspect evidence. Click **View in 3D** to lazy-load `DigitalTwin3D` (`Estimated 3D view`) with Front/Side/Orbit/Reset controls, then **Back to 2D** while keeping exact timestamp and selected marker.
3. **Discover Workspace (`/discover`)**: Switch between **Sports & Exercises**, **Discovery Arena** (`Court`, `Field`, `Track` zones preserving active filters), **Space Planner** (editable 2D floor plan, keyboard nudges/rotation, overlap detection, optional lazy 3D preview, **Open Assess** handoff), and **Skill Map** (graph + mobile browseable list).
4. **Learn Workspace (`/learn`)**: Open a demonstration lesson (`Demonstration` badge), scrub or jump to cues, toggle English/Tamil transcripts, and follow related-skill links.

## 5. Verified Checks & Tested Environments

- **TypeScript (`tsc -b --noEmit`)**: Passed (0 errors).
- **Production Build (`vite build`)**: Passed; `three-viewer`, `DigitalTwin3D`, `Arena3DCanvas`, and `SpacePlanner3DCanvas` emitted as separate lazy chunks with zero `three-viewer` preload in `dist/index.html`.
- **Vitest (`vitest run` in `jsdom`)**: 5 test files, 21 tests passed (`member3Visualization.test.ts`, `SportsDiscoveryArena.test.tsx`, `SportsSkillMap.test.tsx`, `SmartSpacePlanner.test.tsx`, `thiranFlows.test.tsx`).
- **Playwright E2E (`vite preview` on Microsoft Edge Desktop & `360x800` Mobile)**: 10/10 tests passed (`member3.spec.ts` + `thiran.spec.ts`), covering zero 3D preload on `/`, 2D ↔ 3D state preservation, WebGL-unavailable fallback, keyboard-only controls, Tamil + `prefers-reduced-motion`, and Back/Forward scroll restoration.
- **Pending Upstream Connections**: Live Member 2 pose inference, Member 4 cloud session/consent sync, and Member 5 coach-reviewed audio studio assets currently run through typed adapter fallbacks (`sampleVisualizationFixture.ts`, `liveVisionAdapter.ts`, `sessionStorageAdapter.ts`, `contentCatalogAdapter.ts`).


