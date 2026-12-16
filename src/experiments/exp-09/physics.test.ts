import { describe, expect, it } from 'vitest';
import {
  computeFillFactor,
  computeSeriesResistanceOhm,
  computeSolarEfficiencyPercent,
  generateHandbookSolarCurve,
  simulateSolarOperatingPoint
} from './physics.js';

describe('exp-09 Solar Cell physics', () => {
  it('computes FF, efficiency, Rs and sweeps realistic photovoltaic I-V knee', () => {
    const curve15 = generateHandbookSolarCurve(15, 4.0);
    expect(curve15.length).toBe(10);
    const op0 = simulateSolarOperatingPoint({
      lampDistanceCm: 15,
      loadResistanceOhm: 0,
      cellAreaCm2: 4.0
    });
    expect(op0.voltageMv).toBe(0);

    // Check formula unit consistency: mV / mA = Ohm
    expect(computeFillFactor(425, 23.4, 570, 27.6)).toBeCloseTo(0.6322, 3);
    expect(computeSolarEfficiencyPercent(425, 23.4, 4.0, 212)).toBeCloseTo(11.73, 1);
    expect(computeSeriesResistanceOhm(425, 23.4, 340, 15.5)).toBeCloseTo(10.76, 1);
  });

  it('guards invalid irradiance, area, and identical current points', () => {
    expect(computeSolarEfficiencyPercent(400, 20, 0, 200)).toBeNaN();
    expect(computeSeriesResistanceOhm(400, 15, 350, 15)).toBeNaN();
  });
});
