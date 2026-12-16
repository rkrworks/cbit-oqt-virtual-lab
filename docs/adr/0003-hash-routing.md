# ADR 0003: Hash-Based Routing

- **Status:** Accepted
- **Date:** 2026-12-16

## Context
The virtual lab must run identically on local file servers, GitHub Pages, institutional intranets, and offline PWA caches without requiring server-side URL rewrite rules.

## Decision
Use **hash-based routing only** (`#/`, `#/experiments`, `#/experiments/exp-01`, `#/features/<id>`, with a dedicated 404 view for unknown paths) in `src/app/router.ts`. Every route change synchronously calls `dispose()` on the previous active instance before mounting the next route.

## Consequences
- Positive: Zero server configuration required; deep links and offline reloads always resolve `index.html`.
- Positive: Deterministic WebGL cleanup on every navigation prevents GPU context exhaustion.
- Trade-off: URLs contain `#/` rather than History API path segments.
