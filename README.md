# CBIT OQT Virtual Lab — Foundation Platform (`oqt-lab`)

An offline-capable, strictly typed, accessible 3D virtual physics laboratory foundation for **Optics & Quantum Technology Lab (Course 26PYC02, Regulation R26)** at **Chaitanya Bharathi Institute of Technology (CBIT), Hyderabad**.

## What Is Included in v1.0.0 (Foundation)
- **Application Shell:** Hash-based router (`#/`), global error boundary, light/dark/system theme controller, Online/Offline status indicator, Workbox PWA precaching with explicit user-controlled update prompt, and ARIA live-region announcer.
- **Reference Experiment (`exp-01`):** Complete **Torsional Pendulum (Error Analysis)** with pure physics (`src/experiments/exp-01-torsional-pendulum/physics.ts`), interactive Three.js 3D apparatus (`scene.ts`) with full `dispose()`, manual/simulated/sample timing readings, `Reading` + `Badge` provenance enforcement, and accessible `ChartStub` with text table alternative.
- **Complete Catalog (`exp-02` to `exp-15`):** All 15 prescribed handbook experiments registered in manual order with verbatim Aim, Apparatus, Formulas, Precautions, Manual Discrepancy notices, and all 214 Viva-Voce Q&As (marked `status: "planned"`).
- **Contracts & Quality Gates:** Strict TypeScript, zero-warning ESLint, Prettier, Vitest (>= 90% coverage on `src/core` and `exp-01`), Zod data validation, link/external-URL checker, Playwright E2E, offline PWA test, and axe-core accessibility audits.

## Quick Start
Requires **Node 20 LTS** (see `.nvmrc`; compatible with Node >= 18.18).

```bash
npm install
npm run dev       # Start local Vite dev server
npm run verify    # Run full quality gate: typecheck, lint, format, unit tests, data, build, links, E2E & axe
```

## Documentation
- [Architecture & Layer Rules](docs/ARCHITECTURE.md)
- [Contributing Guide (Add a Feature / Add an Experiment)](docs/CONTRIBUTING.md)
- [Data Format & Zod Validation](docs/DATA_FORMAT.md)
- [QA Checklist](docs/QA_CHECKLIST.md)
- [Architecture Decision Records (ADRs)](docs/adr/0001-vite-typescript.md)
- [Source Attribution & License Notice](LICENSE-NOTICE.md)
