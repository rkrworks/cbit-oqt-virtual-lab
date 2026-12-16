import { describe, expect, it } from 'vitest';
import {
  analyzeHallTrials,
  computeCarrierConcentrationPerCm3,
  computeCarrierMobilityCm2PerVs,
  computeCorrectedHallVoltageMv,
  computeHallCoefficientCm3PerC,
  computeSimulatedHallVoltageMv,
  generateHandbookHallSample
} from './physics.js';

describe('exp-11 physics (Hall Effect in Germanium)', () => {
  it('matches handbook Figure 11.2 worked example (RH = 3.167e4, n = 1.971e14, mu = 3167)', () => {
    const trials = generateHandbookHallSample();
    const res = analyzeHallTrials(trials, 0.05, 1500);
    expect(res.slopeVPerA).toBeCloseTo(9.5, 2);
    expect(res.rSquared).toBeCloseTo(1, 5);
    expect(res.rhCm3PerC / 1e4).toBeCloseTo(3.167, 2);
    expect(res.carrierConcPerCm3 / 1e14).toBeCloseTo(1.971, 2);
    expect(res.mobilityCm2PerVs).toBeCloseTo(3166.7, 0);
  });

  it('computes forward Hall voltage, offset correction, and inverse thickness scaling', () => {
    const vThin = computeSimulatedHallVoltageMv(2.0, 1500, 0.05);
    const vThick = computeSimulatedHallVoltageMv(2.0, 1500, 0.1);
    expect(vThin).toBeCloseTo(19.0, 1);
    expect(vThick).toBeCloseTo(9.5, 1);
    expect(computeCorrectedHallVoltageMv(19.4, 0.4)).toBeCloseTo(19.0, 4);
    expect(computeHallCoefficientCm3PerC(9.5, 0.05, 0)).toBeNaN();
    expect(computeCarrierConcentrationPerCm3(0)).toBeNaN();
    expect(computeCarrierMobilityCm2PerVs(3.167e4)).toBeCloseTo(3167, 1);
  });
});
