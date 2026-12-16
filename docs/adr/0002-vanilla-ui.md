# ADR 0002: Vanilla TypeScript UI Instead of a Frontend Framework

- **Status:** Accepted
- **Date:** 2026-12-16

## Context
The app is an offline-first educational virtual lab whose primary visual payload is Three.js 3D scenes and scientific tables. Adding React, Vue, or Angular increases bundle size, upgrade churn, and framework-specific lifecycle friction around imperative WebGL canvases.

## Decision
Use **Vanilla TypeScript** with small, typed DOM component factories (`src/ui/components/`: `Button`, `Field`, `Table`, `Badge`, `Card`, `Tabs`, `Modal`, `Toast`, `Ring`, `ChartStub`).

## Consequences
- Positive: Minimal runtime dependency surface (only `three` and `zod`), tiny JS bundle, and direct imperative lifecycle control over Three.js `dispose()`.
- Positive: Zero framework lock-in; any developer fluent in TypeScript and standard DOM APIs can contribute immediately.
- Trade-off: Views manually re-render dynamic containers (e.g., `renderResults()`) rather than relying on virtual DOM diffing.
