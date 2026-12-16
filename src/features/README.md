# Features (`src/features/`)

This folder holds pluggable platform features (for example: Exam Simulator, Error Radar, Notebook Builder, Least-Count Reader, Spaced Viva Review, Compare Mode, and Progress Dashboard).

## Strict Isolation Rule
1. Every feature registers itself via `registerFeature({ id, title, route, mount(ctx), requires? })` from `src/app/registry.ts`.
2. **Features may NOT import other features directly.** An automated test in `tests/unit/registry.test.ts` fails CI if any file under `src/features/<A>/` imports from `src/features/<B>/`.
3. Cross-feature state is shared exclusively through the typed namespaces in `src/core/storage/store.ts` or queried via `ctx.experiments` / `AppRegistry`.

See `docs/CONTRIBUTING.md` for the step-by-step guide to adding a new feature.
