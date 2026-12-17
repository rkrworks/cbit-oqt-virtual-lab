# Changelog

All notable changes to the CBIT OQT Virtual Lab (`oqt-lab`) are documented here.

## [1.1.0] - 2026-12-16
### Fixed
- **C1 (Broken Header Links):** Removed dead `#workbench`, `#capabilities`, `#faq`, and `#top` links; every sidebar, header, mobile tab bar, and footer link resolves to a real hash route (`#/`, `#/workbench`, `#/experiments`, `#/experiments/exp-NN`).
- **C2 (Single-Shell Architecture):** Stripped the 1,300+ lines of merged static landing markup from `index.html` so it contains only `<head>`, `<div id="app"></div>`, and the module script; `src/main.ts` now mounts strictly into `#app`.
- **H3 (Real Data-Driven Content):** Removed decorative mockups (terminal, diff, fake stat cards) and unproven marketing claims; all UI counts (`15` experiments, `61` formulas, `214` viva Q&As, `10` manual discrepancy notices) are computed directly from `data/experiments.json`, and an explicit unofficial practice-aid disclaimer is displayed on Home.
- **M1 (Unused Asset Removal):** Deleted `public/assets/` (`1.1 MB` of unrelated template payment/company logos, moments, gradient-mesh effects, and template stylesheets), reducing public assets to `16 KB` (`public/icons/` + `robots.txt`), adding `public/icons/icons-credits.json`, and updating `LICENSE-NOTICE.md`.
- **M3 (Clean Footer Links):** Removed `?lab=` tracking parameters from footer links in favor of plain hash routes.
- **M4 (`?lab=` Startup Deep Links):** Fixed `createHashRouter().start()` and `resolveLabQueryToHash()` in `src/app/router.ts` so `?lab=exp-NN` works on startup even when a hash (e.g., `#/experiments`) is already present in the URL.

### Added
- **H1 (Dedicated Workbench Route `#/workbench`):** Built `src/app/workbenchView.ts` providing a 15-setup selector grid, live 3D apparatus viewport, parameter controls, and live readings panel with clean `dispose()` on setup switch and `#/workbench/exp-NN` deep links.
- **H2 (Extended Link-Integrity Gate):** Expanded `scripts/check-links.ts` (wired into `npm run verify`) plus `tests/unit/link-integrity.test.ts` to parse `index.html`, render every route in JSDOM (`#/` through `#/experiments/exp-15`, `#/workbench`, and 404), and inspect all TypeScript source files, markdown docs, and `dist/`—failing on any dead route, dead `#anchor`, `?lab=` internal link, runtime external CDN URL, main JS `> 150 KiB` gzipped, or Workbox precache `> 600 KiB`.
- **M2 (Design-Token System & Calm Academic-Lab Redesign):** Added `src/styles/tokens.css` and `src/styles/main.css` with WCAG 2.2 AA light and dark themes, `prefers-reduced-motion` support, desktop left sidebar (grouped by category), mobile collapsible drawer + bottom tab bar, minimal header (setup name + theme toggle), 44px touch targets, and `src/experiments/referenceTabs.ts` (6 tabs: `Theory`, `Formulas`, `Apparatus`, `Precautions`, `Viva`, `Notebook`).
- **Bundle & Offline Chunking (`vite.config.ts`):** Split `three` into a lazy `three-vendor` chunk with Workbox `CacheFirst` runtime caching (`oqt-lab-three-v1.1.0`), keeping the main JS entry at `99.67 KiB` gzipped (`< 150 KB`) and Workbox precache at `457.78 KiB` (`< 600 KB`).

### Changed
- Upgraded `package.json` version to `1.1.0`.
- Updated `tests/e2e/smoke.spec.ts`, `tests/e2e/a11y.spec.ts`, `tests/e2e/offline.spec.ts`, `tests/e2e/memory.spec.ts`, `tests/e2e/exp01.spec.ts`, and `tests/e2e/experiments-all.spec.ts` to cover `#/workbench`, `?lab=` deep links, light & dark accessibility, portable Playwright memory checks, and 1280px/390px screenshots.

## [1.0.0] - 2026-12-16
### Added
- Initial Vite + Strict TypeScript + Workbox PWA foundation platform, `core/` pure physics/provenance/storage, Zod-validated `data/experiments.json` (15 experiments, 214 Viva Q&As), shared 3D apparatus kit (`src/core/scene3d/`), and interactive implementations for Experiments 01–15.
