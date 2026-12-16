import { describe, expect, it } from 'vitest';
import {
  PLANCK_CODATA_JS,
  analyzePlancksTrials,
  computePhotocurrentUa,
  computePlancksConstantPair,
  computeSaturationCurrentUa,
  computeStoppingPotentialV,
  generateHandbookPlancksSample
} from './physics.js';

describe('exp-10 physics (Planck constant photoelectric effect)', () => {
  it('computes stopping potentials decreasing from Blue to Orange', () => {
    const vBlue = computeStoppingPotentialV(4725, 1.85);
    const vGreen = computeStoppingPotentialV(5290, 1.85);
    const vOrange = computeStoppingPotentialV(6150, 1.85);
    expect(vBlue).toBeGreaterThan(vGreen);
    expect(vGreen).toBeGreaterThan(vOrange);
    expect(vOrange).toBeGreaterThan(0);
  });

  it('matches handbook two-wavelength Planck constant formula and sample h = 6.642e-34 J*s', () => {
    const hSample = computePlancksConstantPair(4725, 0.7745, 6150, 0.165);
    expect(hSample / 1e-34).toBeCloseTo(6.642, 2);

    const trials = generateHandbookPlancksSample();
    const summary = analyzePlancksTrials(trials);
    expect(summary.meanHJs / 1e-34).toBeCloseTo(6.64, 1);
    expect(summary.percentError).toBeLessThan(2);
    expect(summary.workFunctionEv).toBeCloseTo(1.85, 1);
  });

  it('reduces photocurrent to zero below -Vs and raises saturation current at shorter lamp distance', () => {
    const vs = computeStoppingPotentialV(4725, 1.85);
    expect(computePhotocurrentUa(-vs - 0.05, 4725, 15, 1.85)).toBe(0);
    expect(computePhotocurrentUa(2.5, 4725, 15, 1.85)).toBeGreaterThan(0);
    expect(computeSaturationCurrentUa(15)).toBeGreaterThan(computeSaturationCurrentUa(20));
    expect(computePlancksConstantPair(5000, 0.5, 5000, 0.5)).toBeNaN();
    expect(PLANCK_CODATA_JS).toBeCloseTo(6.62607e-34, 38);
  });
});
