# ADR 0001: Vite + Strict TypeScript

- **Status:** Accepted
- **Date:** 2026-12-16

## Context
Multiple contributors will build 14 additional experiments and 8 platform features on top of this foundation. We need fast local builds, native ES modules, offline bundling without runtime CDNs, and compile-time enforcement of contracts (`Reading`, `ExperimentDefinition`, `LabStore`).

## Decision
Use **Vite 5** with **TypeScript 5.6 in strict mode** (`strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitAny: true`, `noUnusedLocals: true`).

## Consequences
- Positive: Contract violations (such as rendering a `Reading` without a `source`) fail at compile time before reaching review.
- Positive: Vite's single-pipeline integration with Vitest and `vite-plugin-pwa` eliminates config drift between build, test, and service worker precaching.
- Trade-off: Contributors must fix all type errors and ESLint strict rules before `npm run verify` passes.
