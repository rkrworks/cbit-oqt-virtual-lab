import { describe, expect, it } from 'vitest';
import {
  analyzeLaserTrials,
  computeGratingElementCm,
  computeLaserWavelengthA,
  computeSpotHalfDistanceCm,
  generateHandbookLaserSample,
  lpiToLinesPerCm
} from './physics.js';

describe('exp-03 Laser wavelength physics', () => {
  it('converts LPI and computes handbook red laser λ = 6536.1 Å', () => {
    expect(lpiToLinesPerCm(2540)).toBeCloseTo(1000, 4);
    expect(computeGratingElementCm(1000)).toBeCloseTo(0.001, 6);

    const spot = computeSpotHalfDistanceCm(1, 1000, 6536.1, 60);
    const calc = computeLaserWavelengthA(spot.twoXCm, 60, 1000, 1);
    expect(calc.wavelengthA).toBeCloseTo(6536.1, 1);
    expect(calc.wavelengthNm).toBeCloseTo(653.61, 2);

    const sample = generateHandbookLaserSample(1000, 6536.1);
    const summary = analyzeLaserTrials(sample);
    expect(summary.meanWavelengthA).toBeCloseTo(6536.1, -1);
    expect(summary.r2).toBeGreaterThan(0.99);
  });

  it('guards evanescent diffraction orders and zero/negative arguments', () => {
    expect(computeSpotHalfDistanceCm(30, 1000, 6536.1, 60).sinTheta).toBeNaN();
    expect(computeLaserWavelengthA(0, 60, 1000, 1).wavelengthA).toBeNaN();
  });
});
