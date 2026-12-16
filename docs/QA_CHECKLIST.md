# QA Checklist (`oqt-lab` v1.1.0 — Full 15-Experiment Suite)

## 1. Platform & Engineering Gate Checks

| # | Item | Status | Notes / Verification |
| :-: | :--- | :---: | :--- |
| 1 | `npm ci` / `npm install` succeeds cleanly with pinned `package-lock.json` | Done | Verified locally with Node 20 / npm lockfile. |
| 2 | Strict TypeScript (`tsc --noEmit`) with zero errors | Done | Verified via `npm run typecheck` (`strict` + `noUncheckedIndexedAccess`). |
| 3 | ESLint (`typescript-eslint` strict) with zero warnings | Done | Verified via `npm run lint` (`--max-warnings=0`). |
| 4 | Prettier formatting check passes | Done | Verified via `npm run format:check`. |
| 5 | Pure physics unit tests (`core/physics` + all `exp-01`..`exp-15` handbook worked examples) | Done | Verified via `npm run test` (Vitest v8 coverage thresholds met). |
| 6 | Structural apparatus label registry & WebGL disposal tests across all 15 scenes | Done | Verified via `tests/unit/scenes-structural.test.ts` (15/15). |
| 7 | `Reading` & `Badge` provenance contract enforced across UI, SVG plots, PNG & CSV exports | Done | Verified on all 15 experiments (`SIMULATED`, `ILLUSTRATIVE SAMPLE DATA`, `REAL MEASUREMENT`); `exp-15` additionally displays `COMPUTATIONAL MODEL (NON-PHYSICAL)`. |
| 8 | Versioned storage (`oqt-lab`, v1, 8 namespaces, `0 -> 1` migration, quarantine, quota fallback) | Done | Verified in `src/core/storage/store.test.ts`. |
| 9 | Feature isolation rule (no feature-to-feature imports) | Done | Enforced automatically by `tests/unit/router-registry.test.ts`. |
| 10 | Hash router + 404 route + `dispose()` / `forceContextLoss()` + < 8 MB delta across 20 switches | Done | Verified via `tests/e2e/smoke.spec.ts` and `tests/e2e/memory.spec.ts` (+1.19 MB delta after GC). |
| 11 | All 15 experiments interactive (`exp-01`..`exp-15` status `"beta"`) with Zod validation | Done | Verified via `npm run check:data` (15 experiments, 61 formulas, 214 viva Q&As). |
| 12 | Offline PWA load works after first visit (prompt-only update, no silent swap) | Done | Verified via Playwright `tests/e2e/offline.spec.ts` and `vite-plugin-pwa`. |
| 13 | Accessibility (axe-core zero serious/critical violations on Home, Catalog, and all 15 experiments) | Done | Verified via `tests/e2e/a11y.spec.ts` (17/17 routes). |
| 14 | Zero runtime external network/CDN calls in built output | Done | Verified via `npm run check:links`. |
| 15 | Tasteskill UI gate (`copy-lint.mjs` & `gate.mjs`) + Deploy checklist | Done | `GATE: PASS`, documented in [DEPLOY.md](DEPLOY.md). |

---

## 2. Per-Experiment 3D Apparatus Verification Table (15 / 15)

| Experiment | Apparatus Items | Items Modelled | Items Labelled | Interactive Controls | Readings Wired | Tests Passing | Draw Calls (`< 350`) | Known Gaps / Notes |
| :--- | :---: | :---: | :---: | :--- | :--- | :---: | :---: | :--- |
| `exp-01` Torsional Pendulum | 6 | 6 | 6 | 5 sliders, manual stopwatch input, camera presets, label toggle | Live period `T`, 5-osc time, `I`, rigidity modulus `η`, Gaussian histogram (`CSV`/`PNG`) | Unit + Struct + E2E + Axe | 49 | [APPARATUS.md](../src/experiments/exp-01-torsional-pendulum/APPARATUS.md); handbook `10^11` vs `10^12` typo noted in UI |
| `exp-02` Newton’s Rings | 5 | 5 | 5 | 4 sliders (`λ`, `R`, ring order `n`, microscope X), backlash screw | Ring diameter `D_n`, wavelength `λ`, `D_m²−D_n²` slope & `PNG`/`CSV` | Unit + Struct + E2E + Axe | 12 | [APPARATUS.md](../src/experiments/exp-02/APPARATUS.md); handbook p.6 prints `Å` unit inside `R` formula |
| `exp-03` Laser Wavelength | 5 | 5 | 5 | 4 sliders (`λ`, grating `lpi`, screen `D`, order `n`) | Diffraction angle `θ_n`, fringe spot `y_n`, mean `λ`, `PNG`/`CSV` | Unit + Struct + E2E + Axe | 12 | [APPARATUS.md](../src/experiments/exp-03/APPARATUS.md) |
| `exp-04` Energy Gap of a Semiconductor | 5 | 5 | 5 | 3 sliders (`diode type`, temperature `T`, reverse bias `V`) | Reverse saturation current `I_s (μA)`, Arrhenius `log₁₀(I_s)` vs `1/T` regression `E_g`, `PNG`/`CSV` | Unit + Struct + E2E + Axe | 12 | [APPARATUS.md](../src/experiments/exp-04/APPARATUS.md); manual slope factor `3.9666e-4` scaling noted |
| `exp-05` Diffraction Grating | 4 | 4 | 4 | 3 sliders (`lpi`, wavelength line `λ`, order `n`) | Double angle `2θ`, computed `λ`, Hg doublet dispersion plot, `PNG`/`CSV` | Unit + Struct + E2E + Axe | 10 | [APPARATUS.md](../src/experiments/exp-05/APPARATUS.md) |
| `exp-06` Numerical Aperture | 5 | 5 | 5 | 3 sliders (`distance L`, `n_core`, `n_clad`) | Theoretical `NA`, `i_max`, cone diameter `W`, `W vs L` fit, `PNG`/`CSV` | Unit + Struct + E2E + Axe | 12 | [APPARATUS.md](../src/experiments/exp-06/APPARATUS.md) |
| `exp-07` Power Losses | 5 | 5 | 5 | 4 sliders (`fibre len`, `turn radius`, `turns`, `split ratio`) | Input/output `dBm`, `α` attenuation, bending loss `dB`, `PNG`/`CSV` | Unit + Struct + E2E + Axe | 12 | [APPARATUS.md](../src/experiments/exp-07/APPARATUS.md); sign convention `ΔP` noted in UI |
| `exp-08` P-N Junction Diode | 5 | 5 | 5 | 3 sliders (`bias polarity`, voltage `V`, `Si/Ge`) | Forward `I_F (mA)` / Reverse `I_R (μA)`, `R_F.B` & `R_R.B`, `I-V` plot, `PNG`/`CSV` | Unit + Struct + E2E + Axe | 12 | [APPARATUS.md](../src/experiments/exp-08/APPARATUS.md) |
| `exp-09` Solar Cell | 4 | 4 | 4 | 3 sliders (`lamp distance d`, load `R_L`, cell area `A`) | `V_oc`, `I_sc`, `P_m`, Fill Factor `FF`, efficiency `η`, `R_s`, `PNG`/`CSV` | Unit + Struct + E2E + Axe | 10 | [APPARATUS.md](../src/experiments/exp-09/APPARATUS.md); `mV × mA` vs `mW` unit alert surfaced |
| `exp-10` Planck’s Constant | 5 | 5 | 5 | 4 sliders (`filter B/G/O`, bias `V`, distance `d`, `φ₀`) | Photocurrent `I (μA)`, stopping potential `V_s`, `h` estimate & `V_s vs ν` OLS fit, `PNG`/`CSV` | Unit + Struct + E2E + Axe | 13 | [APPARATUS.md](../src/experiments/exp-10/APPARATUS.md); `φ₀` omission in manual note surfaced |
| `exp-11` Hall Effect | 4 | 4 | 4 | 4 sliders (`I_x`, `B_Z`, thickness `d`, offset `V₀`) | Corrected `V_H`, Hall slope `V/A`, `R_H`, `n`, mobility `μ`, `PNG`/`CSV` | Unit + Struct + E2E + Axe | 10 | [APPARATUS.md](../src/experiments/exp-11/APPARATUS.md); p.41 vs p.43 axis note + `1.972` vs `1.971e14` note surfaced |
| `exp-12` LED Characteristics | 4 | 4 | 4 | 3 sliders (`R/G/B colour`, supply `V_s`, resistor `R`) | Forward `V_F`, `I_F (mA)`, knee `V_Threshold`, computed `λ`, `I-V` plot, `PNG`/`CSV` | Unit + Struct + E2E + Axe | 11 | [APPARATUS.md](../src/experiments/exp-12/APPARATUS.md) |
| `exp-13` Single Slit Diffraction | 4 | 4 | 4 | 3 sliders (`slit width e`, `λ`, order `n`) | Half-angle `θ_n`, slit width `e`, verified sodium `λ`, `sin θ vs n` fit, `PNG`/`CSV` | Unit + Struct + E2E + Axe | 10 | [APPARATUS.md](../src/experiments/exp-13/APPARATUS.md); p.51 `e` vs `λ` result statement note surfaced |
| `exp-14` Double Slit Diffraction | 4 | 4 | 4 | 4 sliders (`λ`, slit sep `d`, slit width `a`, screen `D`) | Fringe width `β_f`, envelope `W_c`, missing order `m`, `β vs D` plot, `PNG`/`CSV` | Unit + Struct + E2E + Axe | 10 | [APPARATUS.md](../src/experiments/exp-14/APPARATUS.md) |
| `exp-15` Particle in a Potential Box | 4 | 4 | 4 | 4 sliders (`box width L`, state `n`, grid `N`, mass `m`) | Finite-difference Jacobi `E_num` vs `E_ana`, `% Error`, interior nodes, `E_n` bar chart, `PNG`/`CSV` | Unit + Struct + E2E + Axe | 10 | [APPARATUS.md](../src/experiments/exp-15/APPARATUS.md); **honest computational visualiser** (no physical apparatus) |

---

## 3. Items Marked `[Check against handbook]`
None — all 118 pages of `CBIT_OQT_LAB_ULTIMATE_INTERNAL_EXAM_HANDBOOK_2026_27.pdf` extracted cleanly without unreadable pages. Every manual typo or convention ambiguity discovered in the handbook (across Experiments `01, 02, 03, 04, 06, 07, 09, 10, 11, 13`) is preserved verbatim in `data/experiments.json` `"manualDiscrepancy"`, rendered directly inside a warning banner on the corresponding lab page, and tested against exact SI/CGS handbook arithmetic rather than altered silently.

## 4. Simplified 3D Models & Architectural Reasons
To stay comfortably below the strict `<= 350` draw-call budget and `<= 450 KB` total gzipped JS target while running offline at 60 fps desktop / >= 30 fps mobile with deterministic `dispose()`:
1. **Primitive + `InstancedMesh` Lab Hardware (`exp-01`..`exp-14`):** Instead of multi-thousand-polygon CAD/GLTF meshes (threads on screws, knurled vernier grooves, heatsink fins), mechanical instruments (micrometer screws, spectrometer degree plates, thermometer stems, breadboard resistor bodies) use clean geometric primitives (`Cylinder`, `Box`, `Torus`, `Tube`) plus `InstancedMesh` tick arrays. All interactive parameters, vernier/meter readouts, backlash direction, and moving optical beams remain driven 1:1 by the pure `physics.ts` solvers.
2. **Dynamic `CanvasTexture` Optical Projections (`exp-02, 03, 06, 13, 14, 15`):** Interference rings (Newton’s Rings), laser diffraction spots, NA acceptance cones, single/double-slit `I(θ)` patterns, and Matplotlib eigenfunction plots render onto hardware-accelerated 2D `<canvas>` textures mapped directly onto the 3D screens and microscopes so intensity profiles follow exact Bessel/Airy/Fraunhofer/Shockley math without requiring heavyweight post-processing shaders.
3. **Computational Visualiser for Experiment 15 (`Particle in a Potential Box`):** Because Experiment 15 is a Python/NumPy/SciPy numerical exercise with no physical lab hardware, we avoided inventing fake bench instruments and built an honest 3D quantum-well visualiser (`BufferGeometry` eigenstate & probability density ribbons + energy levels driven by an in-browser cyclic Jacobi symmetric tridiagonal eigensolver) alongside labelled compute module cards matching the 4 handbook entries, accompanied by a mandatory `"COMPUTATIONAL MODEL (NON-PHYSICAL)"` warning badge and banner.
