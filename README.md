# CBIT OQT Virtual Lab (`oqt-lab`)

An offline-capable, strictly typed, accessible **3D Virtual Physics Laboratory** for **Optics & Quantum Technology Lab (Course 26PYC02, Regulation R26)** at **Chaitanya Bharathi Institute of Technology (CBIT), Hyderabad**.

## Capabilities (v1.1.0)
- **All 15 Interactive 3D Handbook Labs (`exp-01` to `exp-15`):** Lazy-loaded Three.js 0.160.0 primitive + instanced apparatus benches built with `src/core/scene3d/`, pairing interactive camera presets, raycast/keyboard part inspection, real-time physics animations, live analog/digital meters, SVG plots with OLS regression, and CSV / PNG exports.
- **Computational Quantum Model (`exp-15`):** Honest 3D infinite potential well visualiser driven by an in-browser symmetric tridiagonal Jacobi eigensolver, clearly marked `COMPUTATIONAL MODEL (NON-PHYSICAL)`.
- **Scientific Provenance Contract:** Every onscreen reading and exported CSV/PNG carries an explicit badge (`SIMULATED`, `ILLUSTRATIVE SAMPLE DATA`, or `REAL MEASUREMENT`).
- **Tasteskill UI & Offline PWA:** Precision dark-lab editorial landing experience, zero external CDN requests at runtime, Workbox offline caching (`vite-plugin-pwa`, prompt-only updates), and verified `axe-core` accessibility across all 17 routes.

## Quick Start
Requires **Node 20 LTS** (see `.nvmrc`; compatible with Node >= 18.18).

```bash
npm install
npm run dev       # Start local Vite dev server
npm run verify    # Full gate: typecheck, lint, format, unit tests, data, build, links, E2E, memory & axe
```

## Documentation
- [Architecture & Shared 3D Kit](docs/ARCHITECTURE.md)
- [Contributing Guide (Add a Feature / Add an Experiment)](docs/CONTRIBUTING.md)
- [Vercel Deployment Checklist](docs/DEPLOY.md)
- [Data Format & Zod Validation](docs/DATA_FORMAT.md)
- [QA Checklist (All 15 Experiments)](docs/QA_CHECKLIST.md)
- [Changelog](CHANGELOG.md)
- [Source Attribution & License Notice](LICENSE-NOTICE.md)
