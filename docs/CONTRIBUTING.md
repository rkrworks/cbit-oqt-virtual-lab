# Contributing Guide (`oqt-lab`)

This guide lets any developer add a new **Experiment** or **Feature** on top of the foundation without needing to ask anyone.

## 1. How to Add a New Experiment (e.g., Upgrading `exp-02` from `"planned"` to `"beta"`)

1. **Verify Handbook Source:** Open `data/experiments.json` and review the `exp-02` entry against `CBIT_OQT_LAB_ULTIMATE_INTERNAL_EXAM_HANDBOOK_2026_27.pdf`. Add `parameters` and `checks`, and set `"status": "beta"`. Never invent formulas or results; if a page is unclear, put `"[Check against handbook]"` and note it in [QA_CHECKLIST.md](QA_CHECKLIST.md).
2. **Write Pure Physics (`src/experiments/exp-02/physics.ts`):**
   - Import ONLY from `../../core/physics/index.js`.
   - Implement exact handbook formulas and uncertainty propagation.
3. **Write Worked-Example Unit Tests (`src/experiments/exp-02/physics.test.ts`):**
   - Recompute the handbook's Section 8 worked example by hand in a comment and assert the calculation.
   - Test edge cases: `0`, negative numbers, `NaN`, division by zero, and parameter boundaries.
4. **Build 3D Scene (`src/experiments/exp-02/scene.ts`):**
   - Label every component from the handbook's apparatus list.
   - Implement `dispose()` to cancel `requestAnimationFrame`, remove event listeners, and call `.dispose()` on every geometry, material, texture, and `WebGLRenderer`.
5. **Build Accessible View (`src/experiments/exp-02/view.ts`):**
   - Render every displayed number via `Reading` + `ReadingDisplay` / `ProvenanceBadge`.
   - Display `def.manualDiscrepancy` whenever present.
   - Provide a text alternative for the 3D scene and a text table alternative for any chart.
6. **Wire Definition (`src/experiments/exp-02/definition.ts`):**
   - Replace `createPlannedExperimentDefinition` with your `mount(ctx)` returning an `ExperimentInstance`.

## 2. How to Add a New Feature (e.g., `src/features/exam-simulator/`)

1. Create a folder `src/features/<feature-name>/index.ts`.
2. Export a `FeatureDefinition`:
   ```ts
   import type { FeatureDefinition } from '../../app/registry.js';

   export const examSimulatorFeature: FeatureDefinition = {
     id: 'exam-simulator',
     title: 'Exam Simulator',
     route: '/features/exam-simulator',
     mount(ctx) {
       // Use ctx.store, ctx.experiments, ctx.announce, ctx.toast, ctx.theme
       return { dispose() { /* cleanup */ } };
     }
   };
   ```
3. Register the feature in `src/main.ts` via `registry.registerFeature(examSimulatorFeature)`.
4. **Never import another feature directly** — communicate exclusively via `ctx.store` namespaces (`examAttempts`, `vivaCards`, `notebooks`, etc.) or `ctx.experiments`.

## 3. Pre-PR Checklist (Required Before Opening a Change)
Run the full verification gate:
```bash
npm run verify
```
Confirm:
- [ ] `npm run typecheck` passes with zero errors (strict mode).
- [ ] `npm run lint` passes with zero warnings (`--max-warnings=0`).
- [ ] `npm run format:check` passes.
- [ ] `npm run test` passes with >= 90% coverage on `src/core` and `exp-01`.
- [ ] `npm run check:data` and `npm run check:links` pass (0 external runtime URLs).
- [ ] `npm run test:e2e` passes including `a11y.spec.ts` (0 serious/critical axe issues) and `offline.spec.ts`.
