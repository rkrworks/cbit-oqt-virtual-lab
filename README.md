# CBIT OQT Virtual Lab (`oqt-lab`)

An offline-capable, strictly typed, accessible **3D Virtual Physics Laboratory** for **Optics & Quantum Technology Lab (Course 26PYC02, Regulation R26)** at **Chaitanya Bharathi Institute of Technology (CBIT), Hyderabad**.

> **Disclaimer:** Unofficial student practice aid built strictly from the course handbook (`CBIT_OQT_LAB_ULTIMATE_INTERNAL_EXAM_HANDBOOK_2026_27.pdf`). It does not replace physical laboratory measurements or official department lab manuals.

## Capabilities (v1.1.0)
- **All 15 Interactive 3D Handbook Labs (`exp-01` to `exp-15`):** Lazy-loaded Three.js `0.160.0` primitive + `InstancedMesh` apparatus benches built with `src/core/scene3d/`, pairing interactive camera presets, raycast/keyboard part inspection, live parameter controls, SVG plots with OLS regression, and CSV / PNG exports.
- **Dedicated Workbench (`#/workbench`):** Split-pane apparatus bench with a 15-setup selector grid, live 3D viewport, parameter controls, and live readings panel (`#/workbench/exp-NN` deep links supported).
- **Computational Quantum Model (`exp-15`):** 3D infinite potential well visualiser driven by an in-browser cyclic Jacobi symmetric tridiagonal eigensolver, clearly marked `COMPUTATIONAL MODEL (NON-PHYSICAL)`.
- **Scientific Provenance Contract:** Every onscreen reading and exported CSV/PNG carries an explicit badge (`SIMULATED`, `ILLUSTRATIVE SAMPLE DATA`, or `REAL MEASUREMENT`).
- **6-Tab Reference Workspace:** Every experiment provides `Theory`, `Formulas` (including verbatim `Manual Discrepancy` banners where present), `Apparatus`, `Precautions`, `Viva` (214 Q&As across 15 labs), and `Notebook` (copyable exam skeleton).
- **Calm Academic-Lab UI & Offline PWA:** Single-shell architecture (`<div id="app"></div>`), CSS custom-property design tokens with light and dark themes, desktop left sidebar + mobile bottom tab bar & drawer, `prefers-reduced-motion` support, zero runtime external network/CDN calls, and Workbox offline caching (`vite-plugin-pwa`, prompt-only updates).

## Quick Start
Requires **Node 20 LTS** (see `.nvmrc`; compatible with Node `>= 18.18`).

```bash
npm ci
npm run dev       # Start local Vite dev server
npm run verify    # Full gate: typecheck, lint, format, unit tests, data, build, links, E2E, memory & axe
```

## Documentation
- [Architecture, Workbench & Shared 3D Kit](docs/ARCHITECTURE.md)
- [Contributing Guide (Add a Feature / Add an Experiment)](docs/CONTRIBUTING.md)
- [Vercel Deployment Checklist](docs/DEPLOY.md)
- [Data Format & Zod Validation](docs/DATA_FORMAT.md)
- [QA Checklist (C1–M4, H1–H4, All 15 Experiments)](docs/QA_CHECKLIST.md)
- [Changelog](CHANGELOG.md)
- [Source Attribution & License Notice](LICENSE-NOTICE.md)
