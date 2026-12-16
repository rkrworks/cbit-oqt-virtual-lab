# Architecture (`oqt-lab`)

## 1. Layered Dependency Model

The codebase enforces strict one-way dependencies so physics calculations remain deterministic, testable, and reusable across future features:

```text
+-------------------------------------------------------------------+
|  src/ui/          Reusable accessible DOM components & a11y       |
+-------------------------------------------------------------------+
         ^                                         ^
         |                                         |
+-------------------------------------------------------------------+
|  src/app/         Shell, hash router, registry, theme, errors     |
+-------------------------------------------------------------------+
         ^                                         ^
         |                                         |
+--------------------------------+   +------------------------------+
|  src/experiments/              |   |  src/features/               |
|  exp-01..exp-15                |   |  (pluggable; NO cross-import)|
|  (physics -> core/physics only)|   |  communicates via store/reg  |
+--------------------------------+   +------------------------------+
         |                                         |
         v                                         v
+-------------------------------------------------------------------+
|  src/core/        Pure physics, Reading/provenance, Zod data,     |
|                   versioned localStorage store (zero DOM/Three)   |
+-------------------------------------------------------------------+
```

### Import Rules
1. `src/core/physics/*` MUST be pure TypeScript — zero DOM, zero `window`, zero `Three.js`.
2. `src/experiments/*/physics.ts` MUST import only from `src/core/physics`.
3. `src/features/<A>/` MUST NEVER import from `src/features/<B>/` (enforced by `tests/unit/router-registry.test.ts`).
4. Every rendered or exported numerical value MUST be a `Reading` (`src/core/readings/reading.ts`) rendered via `ReadingDisplay` / `ProvenanceBadge`.

## 2. Data Flow for a `Reading`

1. User adjusts a parameter (`Field`) or enters a manual measurement in `view.ts`.
2. `view.ts` calls pure functions in `physics.ts` (`src/experiments/<id>/physics.ts` -> `src/core/physics/*`).
3. The resulting value + uncertainty is wrapped in `createReading({ value, unit, uncertainty, source, label })` where `source` is `'simulated' | 'sample' | 'real'`.
4. `ReadingDisplay(reading)` renders the numeric value alongside `ProvenanceBadge(reading.source)` (`SIMULATED`, `ILLUSTRATIVE SAMPLE DATA`, or `REAL MEASUREMENT`).
5. CSV exports call `serializeReadingsToCSV(readings)` from `src/core/readings/provenance.ts`, guaranteeing identical provenance tags in exports.

## 3. Versioned Storage (`src/core/storage/`)
- Single `localStorage` key: `"oqt-lab"` containing `schemaVersion: 1` and 8 typed namespaces (`experiments`, `examAttempts`, `calibrationLogs`, `vivaCards`, `comparisons`, `notebooks`, `warningLog`, `readingPracticeScores`).
- On boot, `runMigrations()` upgrades older versions (`0 -> 1`), then `StoreStateV1Schema.parse()` validates with Zod.
- Corrupt payloads are quarantined to `"oqt-lab-corrupt-<timestamp>"` so the app never crashes.
- Quota exceeded or disabled storage automatically falls back to in-memory storage and displays a warning banner.

## 4. Registry & Router (`src/app/registry.ts`, `src/app/router.ts`)
- Hash-only routing (`#/`, `#/experiments`, `#/experiments/exp-01`, `#/features/<id>`, and 404 fallback) works on any static host.
- Every route change invokes `dispose()` on the previously mounted `ExperimentInstance`, releasing all Three.js geometries, materials, animation loops, and listeners.

## 5. Architecture Decision Records
- [ADR 0001: Vite + Strict TypeScript](adr/0001-vite-typescript.md)
- [ADR 0002: Vanilla TypeScript UI over Frameworks](adr/0002-vanilla-ui.md)
- [ADR 0003: Hash-Based Routing](adr/0003-hash-routing.md)
- [ADR 0004: Reading Provenance Design](adr/0004-reading-provenance.md)
- [ADR 0005: Storage Versioning & Quarantine](adr/0005-storage-versioning.md)
- [ADR 0006: Offline PWA Update Policy](adr/0006-offline-update-policy.md)
