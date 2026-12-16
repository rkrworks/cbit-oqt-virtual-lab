import { describe, expect, it } from 'vitest';
import {
  EXP12_LEDS,
  analyzeLedTrials,
  computeBandgapEv,
  computeWavelengthFromThresholdA,
  generateHandbookLedSample,
  solveLedOperatingPoint
} from './physics.js';

describe('exp-12 physics (LED Forward I-V & Wavelength)', () => {
  it('computes wavelengths from handbook threshold voltages close to 6893, 5908, 4629 A', () => {
    for (const led of EXP12_LEDS) {
      const lambdaA = computeWavelengthFromThresholdA(led.thresholdV);
      expect(Math.abs(lambdaA - led.handbookWavelengthA)).toBeLessThan(15);
      expect(computeBandgapEv(led.thresholdV)).toBeCloseTo(led.thresholdV, 4);
    }
    expect(computeWavelengthFromThresholdA(0)).toBeNaN();
  });

  it('keeps forward current near zero below knee voltage and limits current with series resistor', () => {
    const subKnee = solveLedOperatingPoint(1.2, 1.8, 100);
    const conducting = solveLedOperatingPoint(3.2, 1.8, 100);
    const higherRes = solveLedOperatingPoint(3.2, 1.8, 220);
    expect(subKnee.forwardCurrentMa).toBeLessThan(0.5);
    expect(conducting.forwardCurrentMa).toBeGreaterThan(8);
    expect(higherRes.forwardCurrentMa).toBeLessThan(conducting.forwardCurrentMa);
    expect(solveLedOperatingPoint(0, 1.8, 100).forwardCurrentMa).toBe(0);
  });

  it('recovers threshold voltage from linear extrapolation of steep I-V sample curve', () => {
    const trials = generateHandbookLedSample(1);
    const analysis = analyzeLedTrials(trials, 1.8);
    expect(analysis.estimatedThresholdV).toBeCloseTo(1.8, 1);
    expect(analysis.peakCurrentMa).toBeGreaterThan(10);
  });
});
