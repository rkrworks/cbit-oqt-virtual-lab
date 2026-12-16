import { describe, expect, it } from 'vitest';
import {
  computeDynamicResistanceOhm,
  generateHandbookPnDiodeSample,
  simulateDiodeCurrent
} from './physics.js';

describe('exp-08 P-N junction diode physics', () => {
  it('computes forward ~6.45 Ohm and reverse ~2.50 MOhm dynamic resistances', () => {
    const f1 = simulateDiodeCurrent({ biasMode: 0, voltageV: 0.75, diodeType: 0 });
    const f2 = simulateDiodeCurrent({ biasMode: 0, voltageV: 0.88, diodeType: 0 });
    const rf = computeDynamicResistanceOhm(0.75, f1.currentMa * 1e-3, 0.88, f2.currentMa * 1e-3);
    expect(rf).toBeCloseTo(6.45, 0);

    const r1 = simulateDiodeCurrent({ biasMode: 1, voltageV: 5, diodeType: 0 });
    const r2 = simulateDiodeCurrent({ biasMode: 1, voltageV: 10, diodeType: 0 });
    const rr = computeDynamicResistanceOhm(5, r1.currentMicroA * 1e-6, 10, r2.currentMicroA * 1e-6);
    expect(rr).toBeCloseTo(2.5e6, -4);

    expect(generateHandbookPnDiodeSample(0).length).toBe(8);
  });

  it('guards zero current delta and negative bias', () => {
    expect(simulateDiodeCurrent({ biasMode: 0, voltageV: -1, diodeType: 0 }).currentMa).toBeNaN();
    expect(computeDynamicResistanceOhm(1, 0.01, 2, 0.01)).toBeNaN();
  });
});
