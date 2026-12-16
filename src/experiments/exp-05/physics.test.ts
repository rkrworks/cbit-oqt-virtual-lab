import { describe, expect, it } from 'vitest';
import {
  computeDiffractionAngleDeg,
  computeNormalIncidenceWavelengthA,
  formatDegMin,
  generateHandbookHgDoubletSample,
  lpiToLinesPerCmExp05
} from './physics.js';

describe('exp-05 Mercury grating spectroscopy physics', () => {
  it('computes 15,000 LPI rulings and verifies Hg Yellow-1 & Yellow-2 doublet', () => {
    const N = lpiToLinesPerCmExp05(15000);
    expect(N).toBeCloseTo(5905.51, 2);

    const thetaY1 = computeDiffractionAngleDeg(5769.6, N, 1);
    const thetaY2 = computeDiffractionAngleDeg(5791.7, N, 1);
    expect(computeNormalIncidenceWavelengthA(2 * thetaY1, N, 1)).toBeCloseTo(5769.6, 1);
    expect(computeNormalIncidenceWavelengthA(2 * thetaY2, N, 1)).toBeCloseTo(5791.7, 1);

    const sample = generateHandbookHgDoubletSample(15000);
    expect(sample.length).toBe(5);
    expect(formatDegMin(thetaY1)).toContain('19°');
  });

  it('guards invalid angles and evanescent orders', () => {
    expect(computeDiffractionAngleDeg(5769.6, 5905.5, 4)).toBeNaN();
    expect(computeNormalIncidenceWavelengthA(0, 5905.5, 1)).toBeNaN();
    expect(formatDegMin(Number.NaN)).toBe('Beyond 90°');
  });
});
