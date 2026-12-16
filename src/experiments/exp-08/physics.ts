/**
 * Experiment 08: P-N Junction Diode — Pure Physics Module
 * Zero DOM or Three.js dependencies.
 */

export interface PnDiodeParams {
  readonly biasMode: number; // 0 = Forward, 1 = Reverse
  readonly voltageV: number;
  readonly diodeType: number; // 0 = Silicon, 1 = Germanium
}

export const EXP08_DEFAULTS: PnDiodeParams = {
  biasMode: 0,
  voltageV: 0.75,
  diodeType: 0
};

export function simulateDiodeCurrent(params: PnDiodeParams): {
  readonly currentMa: number;
  readonly currentMicroA: number;
  readonly dcResistanceOhm: number;
  readonly isReverse: boolean;
} {
  const { biasMode, voltageV, diodeType } = params;
  if (!Number.isFinite(voltageV) || voltageV < 0) {
    return {
      currentMa: Number.NaN,
      currentMicroA: Number.NaN,
      dcResistanceOhm: Number.NaN,
      isReverse: biasMode >= 0.5
    };
  }
  const isReverse = biasMode >= 0.5;
  const isGe = diodeType >= 0.5;

  if (!isReverse) {
    // Forward bias capped near safe lab supply window (0..2V)
    const vf = Math.min(2.0, voltageV);
    const knee = isGe ? 0.28 : 0.65;
    const bulkR = isGe ? 4.8 : 6.45;
    const soft = 0.045;
    // Smooth diode forward conduction: exponential turn-on transition into ~6.45 ohm series slope
    const excess = (vf - knee) / bulkR;
    const smooth = excess > 0 ? excess : soft * Math.log(1 + Math.exp((vf - knee) / soft));
    const currentA = Math.max(0, vf > knee ? excess + 0.002 * Math.exp(vf - knee) : smooth * 0.02);
    const currentMa = currentA * 1000;
    const dcResistanceOhm = currentA > 1e-6 ? vf / currentA : Number.POSITIVE_INFINITY;
    return {
      currentMa,
      currentMicroA: currentMa * 1000,
      dcResistanceOhm,
      isReverse: false
    };
  }

  // Reverse bias leakage: IR ~ V / 2.5 MOhm
  const i0Ua = isGe ? 12.0 : 0.4;
  const slopeR = isGe ? 0.45e6 : 2.5e6;
  const currentMicroA = voltageV === 0 ? 0 : i0Ua + (voltageV / slopeR) * 1e6;
  const dcResistanceOhm =
    voltageV > 0 ? (voltageV / currentMicroA) * 1e6 : Number.POSITIVE_INFINITY;
  return {
    currentMa: currentMicroA / 1000,
    currentMicroA,
    dcResistanceOhm,
    isReverse: true
  };
}

export function computeDynamicResistanceOhm(
  v1: number,
  i1Amp: number,
  v2: number,
  i2Amp: number
): number {
  if (
    !Number.isFinite(v1) ||
    !Number.isFinite(i1Amp) ||
    !Number.isFinite(v2) ||
    !Number.isFinite(i2Amp) ||
    Math.abs(i2Amp - i1Amp) < 1e-12
  ) {
    return Number.NaN;
  }
  return Math.abs(v2 - v1) / Math.abs(i2Amp - i1Amp);
}

export interface PnDiodeTrial {
  readonly isReverse: boolean;
  readonly voltageV: number;
  readonly currentValue: number;
  readonly currentUnit: 'mA' | 'μA';
  readonly dcResistanceOhm: number;
}

export function generateHandbookPnDiodeSample(diodeType = 0): readonly PnDiodeTrial[] {
  const fwdVoltages = [0.2, 0.4, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9];
  return fwdVoltages.map((v) => {
    const sim = simulateDiodeCurrent({ biasMode: 0, voltageV: v, diodeType });
    return {
      isReverse: false,
      voltageV: v,
      currentValue: Number(sim.currentMa.toFixed(3)),
      currentUnit: 'mA',
      dcResistanceOhm: sim.dcResistanceOhm
    };
  });
}
