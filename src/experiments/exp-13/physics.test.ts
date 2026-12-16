import { describe, expect, it } from 'vitest';
import {
  SODIUM_WAVELENGTH_A,
  analyzeSingleSlitTrials,
  computeSingleSlitIntensity,
  computeSingleSlitMinimumDeg,
  computeSlitWidthCm,
  computeVerifiedWavelengthA,
  formatDegMinExp13,
  generateHandbookSingleSlitSample
} from './physics.js';

describe('exp-13 physics (Single Slit Fraunhofer Diffraction)', () => {
  it('matches handbook sample slit width e = 0.01501 cm and wavelength ~5891 A', () => {
    const trials = generateHandbookSingleSlitSample();
    const res = analyzeSingleSlitTrials(trials);
    expect(res.meanSlitWidthCm).toBeCloseTo(0.01501, 4);
    expect(Math.abs(res.meanWavelengthA - 5891)).toBeLessThan(3);
  });

  it('computes sinc-squared intensity profile with central maximum 1 and zero minima at n*lambda/e', () => {
    expect(computeSingleSlitIntensity(0, 0.15, SODIUM_WAVELENGTH_A)).toBe(1);
    const theta1 = computeSingleSlitMinimumDeg(0.15, SODIUM_WAVELENGTH_A, 1);
    expect(theta1).toBeGreaterThan(0.1);
    expect(computeSingleSlitIntensity(theta1, 0.15, SODIUM_WAVELENGTH_A)).toBeLessThan(1e-10);
    expect(computeSlitWidthCm(0, SODIUM_WAVELENGTH_A, 0.2)).toBeNaN();
    expect(computeVerifiedWavelengthA(0.015, 0, 0.2)).toBeNaN();
    expect(formatDegMinExp13(0.5)).toBe("0° 30'");
  });
});
