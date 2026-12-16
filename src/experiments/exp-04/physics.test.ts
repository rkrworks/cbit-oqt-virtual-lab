import { describe, expect, it } from 'vitest';
import {
  analyzeEnergyGapTrials,
  celsiusToKelvin,
  computeReverseResistanceOhm,
  generateHandbookEnergyGapSample
} from './physics.js';

describe('exp-04 Semiconductor energy gap physics', () => {
  it('computes Kelvin, reverse resistance, and recovers handbook Ge Eg = 0.693 eV', () => {
    expect(celsiusToKelvin(27)).toBeCloseTo(300.15, 2);
    expect(computeReverseResistanceOhm(2, 100)).toBeCloseTo(20000, 1);

    const sample = generateHandbookEnergyGapSample(2.0, 0.693);
    const result = analyzeEnergyGapTrials(sample);
    expect(result.energyGapEv).toBeCloseTo(0.693, 2);
    expect(result.r2).toBeGreaterThan(0.999);
  });

  it('guards invalid temperatures and zero currents', () => {
    expect(celsiusToKelvin(-300)).toBeNaN();
    expect(computeReverseResistanceOhm(2, 0)).toBeNaN();
    expect(analyzeEnergyGapTrials([]).energyGapEv).toBeNaN();
  });
});
