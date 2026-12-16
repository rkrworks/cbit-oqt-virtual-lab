# ADR 0004: Reading Provenance Design

- **Status:** Accepted
- **Date:** 2026-12-16

## Context
In an academic lab simulator, students and examiners must never confuse simulated outputs, illustrative handbook sample datasets, and real student-measured laboratory timings.

## Decision
Represent every displayed or exported numerical value as a typed `Reading` (`src/core/readings/reading.ts`) with a **required** `source: 'real' | 'simulated' | 'sample'` field. All UI rendering passes through `ReadingDisplay` / `ProvenanceBadge`, and all CSV exports pass through `serializeReadingsToCSV`, producing consistent `SIMULATED`, `ILLUSTRATIVE SAMPLE DATA`, or `REAL MEASUREMENT` labels with both text and symbol indicators (never colour-only).

## Consequences
- Positive: Omitting provenance is a compile-time TypeScript error.
- Positive: On-screen badges and exported CSV records share a single source of truth (`PROVENANCE_LABELS`).
- Trade-off: Experiment views must construct `Reading` objects instead of interpolating raw numbers into HTML strings.
