import { describe, expect, it } from 'vitest';
import {
  EXP15_DEFAULTS,
  computeAnalyticalEnergyEv,
  evaluateAnalyticalPsi,
  solveFiniteDifference1DBox
} from './physics.js';

describe('exp-15 physics (1D Infinite Potential Box Eigenvalue Solver)', () => {
  it('matches handbook sample eigenvalues: E1 = 0.3760 eV at L=1.0 nm and E1 = 1.5041 eV at L=0.5 nm', () => {
    expect(computeAnalyticalEnergyEv(1, 1.0, 1.0)).toBeCloseTo(0.376, 3);
    expect(computeAnalyticalEnergyEv(1, 0.5, 1.0)).toBeCloseTo(1.5041, 3);
    expect(computeAnalyticalEnergyEv(0, 1.0, 1.0)).toBeNaN();
    expect(evaluateAnalyticalPsi(1, 0, 1.0)).toBe(0);
    expect(evaluateAnalyticalPsi(1, 0.5, 1.0)).toBeCloseTo(Math.SQRT2, 5);
  });

  it('solves finite-difference Hamiltonian tridiagonal eigenvalues & normalized wavefunctions accurately', () => {
    const states = solveFiniteDifference1DBox({ ...EXP15_DEFAULTS, gridPointsN: 48 }, 5);
    expect(states).toHaveLength(5);
    const e1 = states[0];
    const e2 = states[1];
    expect(e1).toBeDefined();
    expect(e2).toBeDefined();
    if (!e1 || !e2) return;

    expect(e1.numericalEnergyEv).toBeCloseTo(0.376, 2);
    expect(e1.percentError).toBeLessThan(0.5);
    expect(e1.interiorNodes).toBe(0);
    expect(e2.numericalEnergyEv / e1.numericalEnergyEv).toBeCloseTo(4.0, 1);
    expect(e2.interiorNodes).toBe(1);

    // Check trapezoidal normalization integral approx 1
    const dx = 1.0 / (48 + 1);
    let normSum = 0;
    for (let i = 0; i < e1.probDensityPerNm.length - 1; i++) {
      normSum += 0.5 * ((e1.probDensityPerNm[i] ?? 0) + (e1.probDensityPerNm[i + 1] ?? 0)) * dx;
    }
    expect(normSum).toBeCloseTo(1.0, 4);
  });
});
