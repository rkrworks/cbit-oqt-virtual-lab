# Architecture (`oqt-lab`)

## 1. Single-Shell Application Entry (`index.html` -> `#app`)

`index.html` contains only `<head>` (metadata, manifest, icons), `<div id="app"></div>`, and `<script type="module" src="/src/main.ts"></script>`. No static marketing or landing-page markup lives in `index.html`.

`src/main.ts` boots inside an error boundary, mounts the responsive shell (`src/app/shell.ts`) exclusively into `#app`, registers all 15 experiments (`exp-01`..`exp-15`) and pluggable features, initializes the light/dark theme token system (`src/styles/tokens.css`, `src/styles/main.css`), and starts the hash router (`src/app/router.ts`).

## 2. Layered Dependency Model

The codebase enforces strict one-way dependencies so physics calculations remain deterministic, testable, and reusable across experiments and future features:

```text
+-------------------------------------------------------------------+
|  src/ui/          Reusable accessible DOM components & a11y       |
+-------------------------------------------------------------------+
         ^                                         ^
         |                                         |
+--------------------------------+   +------------------------------+
|  src/app/         Shell, hash router, workbenchView, registry,    |
|                   theme, errors                                   |
+--------------------------------+   +------------------------------+
         ^                                         ^
         |                                         |
+--------------------------------+   +------------------------------+
|  src/experiments/              |   |  src/features/               |
|  sharedWorkbench + refTabs +   |   |  (pluggable; NO cross-import)|
|  exp-01..15                    |   |  communicates via store/reg  |
|  physics -> core/physics only  |   +------------------------------+
|  scene   -> core/scene3d only  |                 |
+--------------------------------+                 |
         |                                         |
         v                                         v
+-------------------------------------------------------------------+
|  src/core/        Pure physics, Reading/provenance, Zod data,     |
|                   versioned store, shared 3D apparatus kit        |
+-------------------------------------------------------------------+
```

### Import Rules
1. `src/core/physics/*` MUST be pure TypeScript — zero DOM, zero `window`, zero `Three.js`.
2. `src/experiments/*/physics.ts` MUST import only from `src/core/physics` (and standard library `Math`).
3. `src/experiments/*/scene.ts` is loaded **lazily** via dynamic `import('./scene.js')` when mounting an experiment or workbench selection, keeping the main JS bundle under `150 KB` gzipped and isolating `three-vendor` into its own lazy chunk.
4. `src/features/<A>/` MUST NEVER import from `src/features/<B>/` (enforced by `tests/unit/router-registry.test.ts`).
5. Every rendered or exported numerical value MUST be a `Reading` (`src/core/readings/reading.ts`) rendered via `ReadingDisplay` / `ProvenanceBadge`.

## 3. Routing, Deep Links & Workbench (`#/workbench`)

### Routes
- `#/` — **Home:** Data-driven overview computed directly from `data/experiments.json` (15 experiments, 61 formulas, 214 viva Q&As, 10 manual discrepancy notices), unofficial practice-aid disclaimer, and 15 setup cards with `Start` actions.
- `#/workbench` and `#/workbench/exp-NN` — **Workbench (`src/app/workbenchView.ts`):** Split-pane apparatus bench designed for rapid cross-experiment inspection and live readings without navigating away from the 15-setup grid.
  - **Left/Top Setup Grid:** All 15 setups (`exp-01`..`exp-15`) grouped cleanly with number, title, category, and active-state `aria-pressed` / `aria-current` indicators.
  - **Main Viewport + Live Readings Panel:** Mounts the selected experiment's full interactive 3D apparatus scene, parameter controls, and live readings panel inside the bench, demoting nested experiment `<h1>` elements to `<h2>` so the document preserves a strict single-`<h1>` heading outline. Switching setups calls the previous handle's `dispose()` cleanly before mounting the next setup so WebGL contexts and memory do not leak.
- `#/experiments` — **Catalog:** Filterable index of all 15 experiments.
- `#/experiments/exp-NN` — **Full Experiment View:** Top band with title, aim, status badge, manual discrepancy alert (when present), 3D viewport + camera presets + controls + readings table/plot; bottom band with 6 reference tabs (`Theory`, `Formulas`, `Apparatus`, `Precautions`, `Viva`, `Notebook` via `src/experiments/referenceTabs.ts`).
- `#/features/<id>` — Pluggable feature routes.
- Unknown hash routes render an accessible **404** view with direct links back to `#/` and `#/workbench`.

### Deep Link Resolution (`?lab=exp-NN`)
- On startup, `createHashRouter().start()` in `src/app/router.ts` checks `window.location.search` for `?lab=exp-NN` (or `?lab=workbench|catalog|home`) **unconditionally**, even when a hash is already present in the URL, resolves it via `resolveLabQueryToHash()`, and rewrites the URL to `#/experiments/exp-NN` while stripping the query string via `history.replaceState`.
- Footer and internal navigation links always use plain hash routes (`#/`, `#/workbench`, `#/experiments`) with zero `?lab=` tracking parameters.
- In-page `#anchor` targets and rendered routes are validated by `scripts/check-links.ts` (part of `npm run verify`).

## 4. Data Flow for a Reading

Every numerical reading follows one deterministic pipeline from control input to UI, 3D scene, and persistence:

1. **Input / Trigger:** A user adjusts a `Field` slider or clicks a 3D interactive knob/screw (`setParameter(key, value)`), submits a manual bench measurement form, clicks `Take Simulated Reading`, or clicks `Load Handbook Sample`.
2. **Pure Physics Computation:** `src/experiments/<exp>/physics.ts` computes the physical quantity, regression fit, and uncertainty using pure functions from `src/core/physics/` (zero DOM, zero Three.js).
3. **Provenance Wrapping:** Every result is wrapped with `createReading({ value, unit, uncertainty, source, label })` (`src/core/readings/reading.ts`), tagging `source` as `'simulated'`, `'sample'`, or `'real'`.
4. **Synchronized Output:**
   - **Live UI:** `ReadingDisplay()` + `ProvenanceBadge()` render the formatted value, uncertainty, and provenance pill (`SIMULATED`, `ILLUSTRATIVE SAMPLE DATA`, or `REAL MEASUREMENT`) inside the readings panel and trials table.
   - **3D Scene:** `sceneHandle.update(params)` updates instrument needles, digital readouts, micrometer displacements, and optical patterns (`CanvasTexture`) in `src/experiments/<exp>/scene.ts`.
   - **Plots & Exports:** `ChartStub` plots the series with optional OLS linear regression and PNG export watermark; `serializeReadingsToCSV()` exports CSV rows with explicit provenance columns; `LabStore` records trial counts and completion status under `"oqt-lab"`.

## 5. Shared 3D Apparatus Kit (`src/core/scene3d/`)

All 15 interactive 3D scenes are built from primitive geometry (`Box`, `Cylinder`, `Torus`, `Lathe`, `Tube`, `BufferGeometry`) and dynamic `CanvasTexture` instrumentation through the shared kit in `src/core/scene3d/`:

- `kitMath.ts`: Pure clamped knob angle transforms, analog meter needle mapping, vernier/screw pitch calculations, and scale tick layouts.
- `materials.ts`: Shared PBR material palette (`bench`, `castIron`, `darkMetal`, `brushedSteel`, `brass`, `copper`, `wood`, `plasticCream`, `plasticDark`, `glass`, accents) plus recursive `disposeObject3DTree()`.
- `labels.ts`: `LabelRegistry` mapping every `ApparatusItem` from `data/experiments.json` to an interactive 3D billboard sprite with leader line, raycast hit-testing, and accessibility name sync.
- `instruments.ts`: Reusable instanced instrument builders (`createAnalogMeter`, `createDigitalMeter`, `createRotaryKnob`) minimizing WebGL draw calls (`InstancedMesh` for dial ticks & scales).
- `camera.ts`: Orbit/zoom drag + touch pinch controller with standard camera presets (`front`, `top`, `side`, `closeup`, `reset`).
- `factory.ts`: `createLabScene<TParams>()` assembling the bench, lighting, accessible fallback UI when WebGL is absent, stats tracking (`drawCalls`, `geometries`), animation loop, and deterministic `dispose()` (including `renderer.forceContextLoss()` when owning the `WebGLRenderer`).

## 6. Offline PWA & Chunking Strategy (`vite.config.ts`)

- `three` is split into a dedicated lazy `three-vendor` chunk (`manualChunks`) so the main application entry stays below `150 KB` gzipped.
- Each experiment's 3D scene (`src/experiments/exp-*/scene.ts`) is code-split into its own `3–6 KB` lazy chunk.
- Workbox (`vite-plugin-pwa`, `registerType: 'prompt'`) precaches the app shell, CSS, data, icons, and experiment logic (`< 600 KiB` total) while caching `three-vendor` via a `CacheFirst` runtime cache (`oqt-lab-three-v1.1.0`) on first 3D load so offline reloads work cleanly across all routes.

## 7. Versioned Storage (`src/core/storage/`)
- Single `localStorage` key: `"oqt-lab"` containing `schemaVersion: 1` and 8 typed namespaces (`experiments`, `examAttempts`, `calibrationLogs`, `vivaCards`, `comparisons`, `notebooks`, `warningLog`, `readingPracticeScores`).
- On boot, `runMigrations()` upgrades older versions (`0 -> 1`), then `StoreStateV1Schema.parse()` validates with Zod.
- Corrupt payloads are quarantined to `"oqt-lab-corrupt-<timestamp>"`; quota exceeded or disabled storage automatically falls back to in-memory storage with a visible banner.

## 8. Architecture Decision Records
- [ADR 0001: Vite + Strict TypeScript](adr/0001-vite-typescript.md)
- [ADR 0002: Vanilla TypeScript UI over Frameworks](adr/0002-vanilla-ui.md)
- [ADR 0003: Hash-Based Routing](adr/0003-hash-routing.md)
- [ADR 0004: Reading Provenance Design](adr/0004-reading-provenance.md)
- [ADR 0005: Storage Versioning & Quarantine](adr/0005-storage-versioning.md)
- [ADR 0006: Offline PWA Update Policy](adr/0006-offline-update-policy.md)
