# ADR 0005: Storage Versioning, Quarantine, and Memory Fallback

- **Status:** Accepted
- **Date:** 2026-12-16

## Context
Eight future features will persist state locally across semesters. Unversioned `localStorage` keys risk silent corruption, schema drift, and crashes in private browsing or quota-exhausted browsers.

## Decision
Store all persistent state under a single key (`"oqt-lab"`) with a numeric `schemaVersion` (v1) and 8 typed namespaces validated by Zod (`src/core/storage/`):
1. Sequential migrations (`0 -> 1`, extensible) run automatically on load.
2. Any corrupt or unparseable payload is moved to `"oqt-lab-corrupt-<timestamp>"` before resetting to a clean v1 state.
3. Disabled storage or `QuotaExceededError` triggers a transparent in-memory fallback with a visible user banner.

## Consequences
- Positive: Zero white-screen crashes from corrupted local storage; forensic recovery remains possible from the quarantine key.
- Positive: Future features have reserved, typed namespaces ready without ad-hoc global keys.
- Trade-off: All state updates serialize the single JSON payload (well under typical 5 MB `localStorage` limits).
