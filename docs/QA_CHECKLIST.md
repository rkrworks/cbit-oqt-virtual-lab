# QA Checklist (`oqt-lab` Foundation v1.0.0)

| # | Item | Status | Notes / Verification |
| :-: | :--- | :---: | :--- |
| 1 | `npm install` succeeds cleanly with pinned `package-lock.json` | Done | Verified with Node & pinned exact versions in `package.json` + `package-lock.json`. |
| 2 | Strict TypeScript (`tsc --noEmit`) with zero errors | Done | Verified via `npm run typecheck`. |
| 3 | ESLint (`typescript-eslint` strict) with zero warnings | Done | Verified via `npm run lint` (`--max-warnings=0`). |
| 4 | Prettier formatting check passes | Done | Verified via `npm run format:check`. |
| 5 | Pure physics unit tests (`units`, `uncertainty`, `regression`, `exp-01`) + >=90% coverage | Done | Verified via `npm run test` (Vitest v8 coverage). |
| 6 | Exp-01 matches CBIT Handbook worked example (hand-recomputed in comments) | Done | Verified in `exp-01-torsional-pendulum/physics.test.ts`. Note: handbook p. 10 prints exact numerator/denominator whose quotient is `2.1023e12` Dynes/cm² (handbook printed `10^11` typo); exact formula arithmetic is tested and documented. |
| 7 | `Reading` & `Badge` provenance contract enforced across UI & CSV exports | Done | `Reading.source` is mandatory at compile time; `ReadingDisplay` & `ProvenanceBadge` render `SIMULATED`, `ILLUSTRATIVE SAMPLE DATA`, or `REAL MEASUREMENT`. |
| 8 | Versioned storage (`oqt-lab`, v1, 8 namespaces, `0 -> 1` migration, quarantine, quota fallback) | Done | Verified in `src/core/storage/store.test.ts`. |
| 9 | Feature isolation rule (no feature-to-feature imports) | Done | Enforced automatically by `tests/unit/router-registry.test.ts`. |
| 10 | Hash router + 404 route + `dispose()` on route change | Done | Verified in unit tests and Playwright `smoke.spec.ts`. |
| 11 | All 15 experiments listed (`exp-01` beta, `exp-02`..`exp-15` planned) with Zod validation | Done | Verified via `npm run check:data` (15 experiments, 214 viva Q&As). |
| 12 | Offline PWA load works after first visit (prompt-only update, no silent swap) | Done | Verified via Playwright `tests/e2e/offline.spec.ts` and `vite-plugin-pwa` `registerType: 'prompt'`. |
| 13 | Accessibility (axe-core zero serious/critical violations on Home, Experiments, Exp 01) | Done | Verified via Playwright `tests/e2e/a11y.spec.ts`. |
| 14 | Zero runtime external network/CDN calls in built output | Done | Verified via `npm run check:links` scanning `dist/`. |
| 15 | Full documentation (`ARCHITECTURE.md`, `CONTRIBUTING.md`, `DATA_FORMAT.md`, 6 ADRs, `README.md`, `CHANGELOG.md`, `LICENSE-NOTICE.md`) | Done | All internal links verified via `npm run check:links`. |

## Items Marked `[Check against handbook]`
None — all 118 pages of `CBIT_OQT_LAB_ULTIMATE_INTERNAL_EXAM_HANDBOOK_2026_27.pdf` extracted cleanly with zero unreadable pages. The 10 handbook-documented "Manual Discrepancy" notices are preserved verbatim in `data/experiments.json` and surfaced directly in the UI.
