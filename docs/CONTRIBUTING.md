# Contributing Guide (`oqt-lab`)

This guide lets any developer add, maintain, or extend an **Experiment** or **Feature** while preserving handbook fidelity, strict TypeScript hygiene, 3D resource safety, design-token consistency, and accessibility.

## 1. How to Add or Upgrade an Experiment (Using `sharedWorkbench` & `core/scene3d`)

1. **Verify Handbook Source:** Open `data/experiments.json` and review the entry against `CBIT_OQT_LAB_ULTIMATE_INTERNAL_EXAM_HANDBOOK_2026_27.pdf`. Add `parameters` and `checks`, and set `"status": "beta"`. Never invent formulas or results; if a manual formula contains a discrepancy, preserve the handbook text verbatim and record a `manualDiscrepancy` object + note in [QA_CHECKLIST.md](QA_CHECKLIST.md).
2. **Write Pure Physics (`src/experiments/exp-NN/physics.ts`):**
   - Import ONLY from `../../core/physics/index.js` (no DOM, no Three.js).
   - Implement exact handbook formulas, forward simulation, and trial summary helpers.
3. **Write Worked-Example Unit Tests (`src/experiments/exp-NN/physics.test.ts`):**
   - Recompute the handbook's Section 8 worked example and assert formula outputs, units, and edge cases (`0`, negative values, `NaN`, boundary inputs).
4. **Build Lazy 3D Apparatus Scene (`src/experiments/exp-NN/scene.ts`):**
   - Import shared builders from `../../core/scene3d/index.js` (`createLabScene`, `BENCH_CAMERA_PRESETS`, `createAnalogMeter`, `createDigitalMeter`, `createRotaryKnob`).
   - Build primitive geometry (`Box`, `Cylinder`, `Torus`, `Lathe`, `Tube`, `BufferGeometry`) — reuse `InstancedMesh` for repeated ticks/bolts/pins to keep draw calls well under `350`.
   - Call `ctx.registerPart({ item: ctx.getPartByIndex(k), object, codePartName, anchorOffset: [x, y, z] })` for **every** item in `data/experiments.json`'s `apparatus` array.
   - Register every manually created `BufferGeometry`, `Material`, `CanvasTexture`, and meter handle via `ctx.registerDisposable(...)` so `dispose()` returns WebGL geometries and textures to zero baseline.
   - Wire `ctx.setUpdater(p => ...)` so changing parameters updates physical animation/meshes/meters dynamically, and wire `ctx.setReadingsProvider(...)` to emit typed `Reading` objects.
5. **Document Parts Checklist (`src/experiments/exp-NN/APPARATUS.md`):**
   - List each JSON apparatus ID, handbook name, 3D code object/group name, label text, and status.
6. **Wire Definition (`src/experiments/exp-NN/definition.ts`):**
   - Call `mountSharedWorkbench(def, ctx, { defaultParams, ..., loadScene: () => import('./scene.js').then(...) })` so the scene bundle loads lazily via Vite code-splitting.
   - Supply explicit accessible `altText`, `sampleDataset` (handbook sample data), `manualEntry` (real measurement input where applicable), `analyzeTrials` (including `ChartStub` configuration with OLS regression when linear), and set `isComputational: true` for non-physical computational modules (e.g., `exp-15`).
   - The shared workbench automatically renders the 6-tab reference panel (`Theory`, `Formulas`, `Apparatus`, `Precautions`, `Viva`, `Notebook`) below the interactive bench via `src/experiments/referenceTabs.ts`.
7. **Register Structural & E2E Tests:**
   - Add the scene creator to `tests/unit/scenes-structural.test.ts` so structural apparatus-label and disposal tests automatically enforce parity with `data/experiments.json`.

## 2. Styling & Navigation Conventions
- Use CSS custom properties from `src/styles/tokens.css` (`--surface-*`, `--text-*`, `--accent`, `--border-*`) so both light and dark themes remain WCAG 2.2 AA compliant.
- Use plain hash routes (`#/`, `#/workbench`, `#/experiments`, `#/experiments/exp-NN`) for all links; never add `?lab=` query parameters to internal links (`scripts/check-links.ts` fails the build if any dead route, dead `#anchor`, or `?lab=` internal link is introduced).

## 3. How to Add a New Feature (`src/features/<name>/`)

1. Create `src/features/<feature-name>/index.ts` exporting a `FeatureDefinition`.
2. Register the feature in `src/main.ts` via `registry.registerFeature(...)`.
3. **Never import another feature directly** — communicate exclusively via `ctx.store` namespaces or `ctx.experiments`.

## 4. Pre-PR Verification Gate

Run from the repository root:

```bash
npm run verify
```

This runs `typecheck`, `lint`, `format:check`, `test` (unit + structural + coverage), `check:data`, `build`, `check:links` (link integrity + bundle/precache budgets + zero runtime CDN URLs), and `test:e2e` (Playwright functional, accessibility, offline, and memory checks).
