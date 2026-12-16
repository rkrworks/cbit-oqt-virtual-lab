import { describe, expect, it } from 'vitest';
import {
  EXP14_DEFAULTS,
  analyzeDoubleSlitTrials,
  computeCentralEnvelopeWidthMm,
  computeDoubleSlitIntensity,
  computeFringeWidthMm,
  computeMissingOrderInfo,
  generateHandbookDoubleSlitSample
} from './physics.js';

describe('exp-14 physics (Double Slit Interference + Diffraction)', () => {
  it('matches handbook sample result (beta_theo = 1.625 mm, Wc = 13.00 mm, missing order 4)', () => {
    const theo = computeFringeWidthMm(650, 1000, 0.4);
    const wc = computeCentralEnvelopeWidthMm(650, 1000, 0.1);
    const missing = computeMissingOrderInfo(0.4, 0.1);
    expect(theo).toBeCloseTo(1.625, 4);
    expect(wc).toBeCloseTo(13.0, 3);
    expect(missing.firstMissingOrder).toBe(4);
    expect(missing.centralBrightCount).toBe(7);

    const trials = generateHandbookDoubleSlitSample();
    const summary = analyzeDoubleSlitTrials(trials);
    expect(summary.meanExpFringeMm).toBeCloseTo(1.63, 3);
    expect(summary.meanErrorPct).toBeCloseTo(0.31, 1);
  });

  it('extinguishes intensity at y = 4 * beta_f when d/a = 4 (missing order m = +/-4)', () => {
    expect(computeDoubleSlitIntensity(0, EXP14_DEFAULTS)).toBe(1);
    // m = 4 fringe occurs at y = 4 * 1.625 = 6.50 mm which equals Wc/2 (first diffraction minimum)
    expect(computeDoubleSlitIntensity(6.5, EXP14_DEFAULTS)).toBeLessThan(1e-6);
    expect(computeFringeWidthMm(650, 1000, 0)).toBeNaN();
    expect(computeCentralEnvelopeWidthMm(650, 1000, 0)).toBeNaN();
  });
});
