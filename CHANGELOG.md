# Changelog

All notable changes to the CBIT OQT Virtual Lab foundation platform are documented here.

## [1.0.0] - 2026-12-16
### Added
- Strict TypeScript + Vite + Three.js + Workbox PWA foundation shell (`src/app/`, `src/ui/`).
- Pure physics core (`src/core/physics/`: `units.ts`, `uncertainty.ts`, `regression.ts`).
- `Reading` & provenance contract (`src/core/readings/`) enforcing `SIMULATED`, `ILLUSTRATIVE SAMPLE DATA`, and `REAL MEASUREMENT` labels on screen and in CSV exports.
- Versioned `localStorage` store (`oqt-lab`, schema v1) with all 8 feature namespaces, `0 -> 1` migration, corruption quarantine, and memory fallback.
- Zod-validated `data/experiments.json` extracted from the 2026–27 CBIT 26PYC02 Handbook (all 15 experiments, 214 Viva Q&As, 10 Manual Discrepancy boxes).
- Full reference implementation of Experiment 01 (Torsional Pendulum) + 14 registered planned experiment stubs (`exp-02`..`exp-15`).
- End-to-end quality gate (`npm run verify`) covering TypeScript, ESLint, Prettier, Vitest coverage, data/link validation, Vite PWA build, Playwright E2E, offline reload, and axe-core accessibility checks.
