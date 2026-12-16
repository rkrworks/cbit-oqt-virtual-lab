import { describe, expect, it } from 'vitest';
import {
  computeAdaptorLossUw,
  computeAttenuationDbPerM,
  computeOneMeterCableLossUw,
  generateHandbookPowerLossSample,
  simulateBendingOutputUw
} from './physics.js';

describe('exp-07 Optical fibre power loss physics', () => {
  it('reproduces handbook bending losses (0.56, 1.19, 1.86 uW) and cable/adaptor losses (3.90, 8.60 uW)', () => {
    expect(simulateBendingOutputUw(24.2, 1, 10).lossUw).toBeCloseTo(0.56, 2);
    expect(simulateBendingOutputUw(24.2, 2, 10).lossUw).toBeCloseTo(1.19, 2);
    expect(simulateBendingOutputUw(24.2, 3, 10).lossUw).toBeCloseTo(1.86, 2);

    expect(computeOneMeterCableLossUw(24.2, 16.4)).toBeCloseTo(3.9, 2);
    const adp = computeAdaptorLossUw(24.2, 16.4, 3.9);
    expect(adp.oneMeterLossUw).toBeCloseTo(3.9, 2);
    expect(adp.adaptorLossUw).toBeCloseTo(8.6, 2);

    expect(computeAttenuationDbPerM(24.2, 16.4, 2)).toBeCloseTo(0.844, 2);
    expect(generateHandbookPowerLossSample().length).toBe(4);
  });

  it('guards non-positive powers and lengths', () => {
    expect(computeAttenuationDbPerM(0, 10, 1)).toBeNaN();
    expect(simulateBendingOutputUw(-5, 1, 10).pOutUw).toBeNaN();
  });
});
