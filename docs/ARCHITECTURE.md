# Architecture (`oqt-lab`)

## 1. Layered Dependency Model

The codebase enforces strict one-way dependencies so physics calculations remain deterministic, testable, and reusable across experiments and future features:

```text
+-------------------------------------------------------------------+
|  src/ui/          Reusable accessible DOM components & a11y       |
+-------------------------------------------------------------------+
         ^                                         ^
         |                                         |
+--------------------------------+   +------------------------------+
|  src/app/         Shell, hash router, registry, theme, errors     |
+--------------------------------+   +------------------------------+
         ^                                         ^
         |                                         |
+--------------------------------+   +------------------------------+
|  src/experiments/              |   |  src/features/               |
|  sharedWorkbench + exp-01..15  |   |  (pluggable; NO cross-import)|
|  physics -> core/physics only  |   |  communicates via store/reg  |
|  scene   -> core/scene3d only  |   +------------------------------+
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
3. `src/experiments/*/scene.ts` is loaded **lazily** via dynamic `import('./scene.js')` when mounting an experiment route, keeping initial bundle size fast and chunked per apparatus.
4. `src/features/<A>/` MUST NEVER import from `src/features/<B>/` (enforced by `tests/unit/router-registry.test.ts`).
5. Every rendered or exported numerical value MUST be a `Reading` (`src/core/readings/reading.ts`) rendered via `ReadingDisplay` / `ProvenanceBadge`.

## 2. Shared 3D Apparatus Kit (`src/core/scene3d/`)

All 15 interactive 3D scenes are built from primitive geometry (`Box`, `Cylinder`, `Torus`, `Lathe`, `Tube`, `BufferGeometry`) and dynamic `CanvasTexture` instrumentation through the shared kit in `src/core/scene3d/`:

- `kitMath.ts`: Pure clamped knob angle transforms, analog meter needle mapping, vernier/screw pitch calculations, and scale tick layouts.
- `materials.ts`: Shared PBR material palette (`bench`, `castIron`, `darkMetal`, `brushedSteel`, `brass`, `copper`, `wood`, `plasticCream`, `plasticDark`, `glass`, accents) plus recursive `disposeObject3DTree()`.
- `labels.ts`: `LabelRegistry` mapping every `ApparatusItem` from `data/experiments.json` to an interactive 3D billboard sprite with leader line, raycast hit-testing, and accessibility name sync.
- `instruments.ts`: Reusable instanced instrument builders (`createAnalogMeter`, `createDigitalMeter`, `createRotaryKnob`) minimizing WebGL draw calls (`InstancedMesh` for dial ticks & scales).
- `camera.ts`: Orbit/zoom drag + touch pinch controller with standard camera presets (`front`, `top`, `side`, `closeup`, `reset`).
- `factory.ts`: `createLabScene<TParams>()` assembling the bench, lighting, fallback UI when WebGL is absent, stats tracking (`drawCalls`, `geometries`), animation loop, and deterministic `dispose()` (including `renderer.forceContextLoss()` when owning the `WebGLRenderer`).

## 3. Data Flow for a `Reading` & Shared Workbench

1. User adjusts a parameter slider (`Field`), rotates a 3D knob, or enters a manual measurement in `view.ts` / `src/experiments/sharedWorkbench.ts`.
2. Pure functions in `physics.ts` (`src/experiments/<id>/physics.ts` -> `src/core/physics/*`) recompute derived physical observables.
3. Each observable + uncertainty is wrapped in `createReading({ value, unit, uncertainty, source, label })` where `source` is `'simulated' | 'sample' | 'real'`.
4. `ReadingDisplay(reading)` renders the numeric value alongside `ProvenanceBadge(reading.source)` (`SIMULATED`, `ILLUSTRATIVE SAMPLE DATA`, or `REAL MEASUREMENT`). Experiment 15 additionally carries a permanent `COMPUTATIONAL MODEL (NON-PHYSICAL)` header disclosure badge and banner.
5. CSV exports call `serializeReadingsToCSV()` (`src/core/readings/provenance.ts`), and `ChartStub` supports interactive SVG plotting (`bar`, `line`, `scatter`), OLS linear regression (`linearRegression()`), accessible data table fallback, and PNG download with provenance watermark.

## 4. Versioned Storage (`src/core/storage/`)
- Single `localStorage` key: `"oqt-lab"` containing `schemaVersion: 1` and 8 typed namespaces (`experiments`, `examAttempts`, `calibrationLogs`, `vivaCards`, `comparisons`, `notebooks`, `warningLog`, `readingPracticeScores`).
- On boot, `runMigrations()` upgrades older versions (`0 -> 1`), then `StoreStateV1Schema.parse()` validates with Zod.
- Corrupt payloads are quarantined to `"oqt-lab-corrupt-<timestamp>"`; quota exceeded or disabled storage automatically falls back to in-memory storage with a visible banner.

## 5. Architecture Decision Records
- [ADR 0001: Vite + Strict TypeScript](adr/0001-vite-typescript.md)
- [ADR 0002: Vanilla TypeScript UI over Frameworks](adr/0002-vanilla-ui.md)
- [ADR 0003: Hash-Based Routing](adr/0003-hash-routing.md)
- [ADR 0004: Reading Provenance Design](adr/0004-reading-provenance.md)
- [ADR 0005: Storage Versioning & Quarantine](adr/0005-storage-versioning.md)
- [ADR 0006: Offline PWA Update Policy](adr/0006-offline-update-policy.md)
