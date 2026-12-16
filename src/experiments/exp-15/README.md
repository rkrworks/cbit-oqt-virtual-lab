# Experiment 15: Particle in a Potential Box

- **Status:** `planned`
- **Category:** Computational Quantum Mechanics
- **CBIT Manual Reference:** Page 58
- **Aim:** To numerically evaluate the energy eigenvalues (En) and the corresponding normalized eigenfunctions (ψn(x)) and probability densities (|ψn(x)|2) of a quantum particle (electron) confined in a one-dimensional infinite potential well using Python, and verify them against exact analytical solutions.

## Next Steps for Contributors
1. Add `physics.ts` (pure functions importing only `src/core/physics`).
2. Add `physics.test.ts` verifying the CBIT handbook worked example.
3. Add `scene.ts` (Three.js scene with complete `dispose()`) and `view.ts`.
4. Populate `parameters` and `checks` in `data/experiments.json` and update `status` to `"alpha"` or `"beta"`.
