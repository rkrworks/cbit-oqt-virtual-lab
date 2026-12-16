/**
 * Experiment 04: Semiconductor Energy Gap — Pure Physics Module
 * Zero DOM or Three.js dependencies.
 */
import { linearRegression } from '../../core/physics/index.js';

export interface EnergyGapParams {
  readonly tempC: number;
  readonly reverseVoltageV: number;
  readonly trueEgEv: number;
}

export const EXP04_DEFAULTS: EnergyGapParams = {
  tempC: 55,
  reverseVoltageV: 2.0,
  trueEgEv: 0.693
};

/** Handbook Section 7 factor: 2K / log10(e) = 3.9666e-4 eV/K */
export const HANDBOOK_EG_SLOPE_FACTOR = 3.9666e-4;

export function celsiusToKelvin(tempC: number): number {
  if (!Number.isFinite(tempC) || tempC < -273.15) return Number.NaN;
  return tempC + 273.15;
}

export function simulateReverseCurrentMicroA(
  tempC: number,
  reverseVoltageV: number,
  egEv: number
): number {
  const T = celsiusToKelvin(tempC);
  if (!Number.isFinite(T) || !Number.isFinite(reverseVoltageV) || !Number.isFinite(egEv)) {
    return Number.NaN;
  }
  if (reverseVoltageV <= 0 || egEv <= 0) return Number.NaN;
  // Base 25 C saturation current calibrated so Ge gives laboratory microampere scale
  const Tref = 298.15;
  const twoKLog10E = HANDBOOK_EG_SLOPE_FACTOR;
  const log10Ratio = (egEv / twoKLog10E) * (1 / Tref - 1 / T);
  const baseI25 = 18 * (1 + 0.02 * (reverseVoltageV - 2));
  return baseI25 * Math.pow(10, log10Ratio);
}

export function computeReverseResistanceOhm(voltageV: number, currentMicroA: number): number {
  if (
    !Number.isFinite(voltageV) ||
    !Number.isFinite(currentMicroA) ||
    currentMicroA <= 0 ||
    voltageV <= 0
  ) {
    return Number.NaN;
  }
  return voltageV / (currentMicroA * 1e-6);
}

export interface EnergyGapTrial {
  readonly tempC: number;
  readonly tempK: number;
  readonly currentMicroA: number;
  readonly resistanceOhm: number;
  readonly invTempK: number;
  readonly log10R: number;
}

export function analyzeEnergyGapTrials(trials: readonly EnergyGapTrial[]): {
  readonly slopeK: number;
  readonly energyGapEv: number;
  readonly r2: number;
} {
  if (trials.length < 2) {
    return { slopeK: Number.NaN, energyGapEv: Number.NaN, r2: Number.NaN };
  }
  const reg = linearRegression(
    trials.map((t) => t.invTempK),
    trials.map((t) => t.log10R)
  );
  const energyGapEv = Number.isFinite(reg.slope)
    ? reg.slope * HANDBOOK_EG_SLOPE_FACTOR
    : Number.NaN;
  return { slopeK: reg.slope, energyGapEv, r2: reg.r2 };
}

export function generateHandbookEnergyGapSample(
  reverseVoltageV = 2.0,
  egEv = 0.693
): readonly EnergyGapTrial[] {
  const tempsC = [70, 65, 60, 55, 50, 45, 40, 35, 30];
  return tempsC.map((tc) => {
    const tempK = celsiusToKelvin(tc);
    const currentMicroA = Number(
      simulateReverseCurrentMicroA(tc, reverseVoltageV, egEv).toFixed(2)
    );
    const resistanceOhm = computeReverseResistanceOhm(reverseVoltageV, currentMicroA);
    return {
      tempC: tc,
      tempK,
      currentMicroA,
      resistanceOhm,
      invTempK: 1 / tempK,
      log10R: Math.log10(resistanceOhm)
    };
  });
}
