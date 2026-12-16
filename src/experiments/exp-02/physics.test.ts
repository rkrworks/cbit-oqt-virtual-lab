import { describe, expect, it } from 'vitest';
import {
  analyzeNewtonRings,
  computeDarkRingDiameterCm,
  computeRingDiameterFromSidesCm,
  generateHandbookNewtonSample
} from './physics.js';

describe('exp-02 Newton rings physics', () => {
  it('computes dark ring diameter and recovers handbook R = 100.12 cm', () => {
    const sample = generateHandbookNewtonSample(5893, 100.12);
    expect(sample.length).toBe(9);
    const d10 = computeDarkRingDiameterCm(10, 100.12, 5893);
    expect(d10).toBeCloseTo(0.4858, 3);

    const analysis = analyzeNewtonRings(sample, 5893);
    expect(analysis.radiusCm).toBeCloseTo(100.12, 1);
    expect(analysis.r2).toBeGreaterThan(0.9999);
  });

  it('computes left-right ring diameter difference', () => {
    expect(computeRingDiameterFromSidesCm(4.243, 3.757)).toBeCloseTo(0.486, 4);
  });

  it('returns NaN for invalid or non-positive parameters', () => {
    expect(computeDarkRingDiameterCm(5, -10, 5893)).toBeNaN();
    expect(computeDarkRingDiameterCm(-1, 100, 5893)).toBeNaN();
    expect(analyzeNewtonRings([{ orderN: 2, diameterCm: 0.2 }], 5893).radiusCm).toBeNaN();
  });
});
