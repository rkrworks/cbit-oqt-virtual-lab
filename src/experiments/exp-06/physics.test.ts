import { describe, expect, it } from 'vitest';
import {
  analyzeNaTrials,
  computeAcceptanceAngleDeg,
  computeExperimentalNA,
  computeFractionalIndexChange,
  computeTheoreticalNA,
  generateHandbookNaSample
} from './physics.js';

describe('exp-06 Numerical Aperture physics', () => {
  it('computes theoretical and experimental NA ~ 0.4988 and i_max ~ 29.92 deg', () => {
    const theo = computeTheoreticalNA(1.49, 1.404);
    expect(theo).toBeCloseTo(0.4988, 3);
    expect(computeAcceptanceAngleDeg(theo)).toBeCloseTo(29.92, 1);
    expect(computeFractionalIndexChange(1.49, 1.404)).toBeCloseTo(0.0577, 3);

    const sample = generateHandbookNaSample(0.4988);
    const analysis = analyzeNaTrials(sample);
    expect(analysis.meanNA).toBeCloseTo(0.4988, 3);
    expect(analysis.meanAngleDeg).toBeCloseTo(29.92, 1);
    expect(analysis.r2).toBeGreaterThan(0.999);
  });

  it('guards core <= clad and zero distances', () => {
    expect(computeTheoreticalNA(1.4, 1.49)).toBeNaN();
    expect(computeExperimentalNA(10, 0)).toBeNaN();
    expect(computeAcceptanceAngleDeg(1.2)).toBeNaN();
  });
});
