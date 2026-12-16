import { linearRegression } from '../../core/physics/regression.js';

export const ELECTRON_CHARGE_C = 1.602176634e-19;
export const GE_CONDUCTIVITY_S_PER_CM = 0.1;
export const GE_REFERENCE_RH_CM3_PER_C = 3.1667e4;

export interface HallParams {
  readonly specimenCurrentMa: number;
  readonly magneticFieldGauss: number;
  readonly waferThicknessCm: number;
  readonly offsetVoltageMv: number;
}

export const EXP11_DEFAULTS: HallParams = {
  specimenCurrentMa: 2.5,
  magneticFieldGauss: 1500,
  waferThicknessCm: 0.05,
  offsetVoltageMv: 0.4
};

export interface HallTrial {
  readonly specimenCurrentMa: number;
  readonly magneticFieldGauss: number;
  readonly observedV1Mv: number;
  readonly offsetV0Mv: number;
  readonly correctedVhMv: number;
}

export function computeCorrectedHallVoltageMv(v1Mv: number, v0Mv: number): number {
  return v1Mv - v0Mv;
}

/**
 * Simulated true Hall voltage (mV) from V_H = (R_H * B_Z * I_x) / (d * 10^8).
 */
export function computeSimulatedHallVoltageMv(
  specimenCurrentMa: number,
  magneticFieldGauss: number,
  waferThicknessCm: number,
  rhCm3PerC = GE_REFERENCE_RH_CM3_PER_C
): number {
  if (!(waferThicknessCm > 0)) return Number.NaN;
  const slopeVPerA = (rhCm3PerC * magneticFieldGauss) / (waferThicknessCm * 1e8);
  return slopeVPerA * specimenCurrentMa;
}

/**
 * Handbook formula (Exp 11, p.41-43):
 * R_H = (Slope * d / B_Z) * 10^8 cm^3/C where Slope = dV_H / dI_x in mV/mA = V/A.
 */
export function computeHallCoefficientCm3PerC(
  slopeVPerA: number,
  waferThicknessCm: number,
  magneticFieldGauss: number
): number {
  if (!(magneticFieldGauss > 0) || !(waferThicknessCm > 0)) return Number.NaN;
  return ((slopeVPerA * waferThicknessCm) / magneticFieldGauss) * 1e8;
}

export function computeCarrierConcentrationPerCm3(rhCm3PerC: number): number {
  const absRh = Math.abs(rhCm3PerC);
  if (!(absRh > 0)) return Number.NaN;
  return 1 / (ELECTRON_CHARGE_C * absRh);
}

export function computeCarrierMobilityCm2PerVs(
  rhCm3PerC: number,
  conductivitySPerCm = GE_CONDUCTIVITY_S_PER_CM
): number {
  return conductivitySPerCm * Math.abs(rhCm3PerC);
}

export function analyzeHallTrials(
  trials: readonly HallTrial[],
  waferThicknessCm: number,
  magneticFieldGauss: number
): {
  readonly slopeVPerA: number;
  readonly rSquared: number;
  readonly rhCm3PerC: number;
  readonly carrierConcPerCm3: number;
  readonly mobilityCm2PerVs: number;
} {
  if (trials.length === 0) {
    return {
      slopeVPerA: Number.NaN,
      rSquared: Number.NaN,
      rhCm3PerC: Number.NaN,
      carrierConcPerCm3: Number.NaN,
      mobilityCm2PerVs: Number.NaN
    };
  }

  let slopeVPerA = Number.NaN;
  let rSquared = Number.NaN;
  const firstTrial = trials[0];
  if (trials.length >= 2) {
    const reg = linearRegression(
      trials.map((t) => t.specimenCurrentMa),
      trials.map((t) => t.correctedVhMv)
    );
    slopeVPerA = reg.slope;
    rSquared = reg.r2;
  } else if (firstTrial && firstTrial.specimenCurrentMa > 0) {
    slopeVPerA = firstTrial.correctedVhMv / firstTrial.specimenCurrentMa;
  }

  const rhCm3PerC = computeHallCoefficientCm3PerC(slopeVPerA, waferThicknessCm, magneticFieldGauss);
  const carrierConcPerCm3 = computeCarrierConcentrationPerCm3(rhCm3PerC);
  const mobilityCm2PerVs = computeCarrierMobilityCm2PerVs(rhCm3PerC);

  return {
    slopeVPerA,
    rSquared,
    rhCm3PerC,
    carrierConcPerCm3,
    mobilityCm2PerVs
  };
}

/**
 * Handbook sample observation table & Figure 11.2 (Exp 11, p.43):
 * At B_Z = 1500 Gauss, d = 0.05 cm, Slope = 9.50 V/A => R_H = 3.167e4 cm^3/C,
 * n = 1.971e14 cm^-3, mu = 3167 cm^2/(V*s).
 */
export function generateHandbookHallSample(): readonly HallTrial[] {
  const offset = 0.4;
  return [1.0, 2.0, 3.0, 4.0, 5.0].map((ix) => {
    const vh = Number((9.5 * ix).toFixed(2));
    return {
      specimenCurrentMa: ix,
      magneticFieldGauss: 1500,
      observedV1Mv: Number((vh + offset).toFixed(2)),
      offsetV0Mv: offset,
      correctedVhMv: vh
    };
  });
}
