# Changelog

All notable changes to the CBIT OQT Virtual Lab (`oqt-lab`) are documented here.

## [1.1.0] - 2026-12-16
### Added
- **Shared 3D Apparatus Kit (`src/core/scene3d/`):** Shared PBR palette, instanced dial/digital meters & rotary knobs (`InstancedMesh`), orbit/pinch camera presets (`BENCH_CAMERA_PRESETS`), raycast + accessible billboard label registry (`LabelRegistry`), and full GPU disposal (`dispose()` + `forceContextLoss()`).
- **Full 3D Apparatus Implementations (`exp-02` to `exp-15`):** Replaced all 14 planned stubs with pure physics modules (`physics.ts` + handbook worked-example `physics.test.ts`), lazy-loaded 3D apparatus scenes (`scene.ts`), parts checklists (`APPARATUS.md`), interactive SVG plots + OLS regression + PNG export (`ChartStub.ts`), CSV export, and shared workbench (`sharedWorkbench.ts`).
- **Experiment 15 Computational Visualiser:** Implemented real symmetric tridiagonal finite-difference Hamiltonian Jacobi solver and 3D potential well + wavefunction/probability ribbons with prominent non-physical disclosure.
- **Home UI Rebuild & Polish (`design-taste-frontend`):** Rebuilt landing layout, shell routing, and styles passing `copy-lint.mjs` and `gate.mjs` (`GATE: PASS`) cleanly with zero external runtime URLs.
- **Expanded Verification Suite:** Added `tests/unit/scenes-structural.test.ts` (all 15 label/disposal checks), `tests/e2e/experiments-all.spec.ts` (15-lab functional, export & 1280px/390px screenshots), `tests/e2e/memory.spec.ts` (20-switch Chromium heap leak guard), full 17-route `axe-core` checks (`tests/e2e/a11y.spec.ts`), `vercel.json`, and `docs/DEPLOY.md`.

### Changed
- Upgraded `data/experiments.json` status from `"planned"` to `"beta"` with validated parameter definitions for `exp-02`..`exp-15` without modifying any handbook formulas, viva answers, precautions, sample results, or discrepancy notices.
- Fixed operator precedence and bias-mode fallback in `exp-08/definition.ts` so loading the forward handbook sample always plots and computes `R_F.B`.

## [1.0.0] - 2026-12-16
### Added
- Initial Vite + Strict TypeScript + Workbox PWA foundation platform, `core/` pure physics/provenance/storage, Zod-validated `data/experiments.json` (15 experiments, 214 Viva Q&As), and reference implementation of Experiment 01 (Torsional Pendulum).
