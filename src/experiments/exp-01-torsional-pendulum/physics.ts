/**
 * Experiment 01: Error Analysis – Torsional Pendulum (PURE Physics Module)
 * Imports ONLY from src/core/physics. Zero DOM or Three.js dependencies.
 *
 * Handbook formulas (CBIT 26PYC02, Exp 1 Section 7 & Appendix A):
 *   1. Moment of inertia of circular disc: I = M * R^2 / 2  (g·cm^2)
 *   2. Torsional rigidity constant:        C = (pi * eta * a^4) / (2 * l)
 *   3. Time period of torsional SHM:       T = 2 * pi * sqrt(I / C)
 *   4. Gaussian estimated period:          T = x_bar + delta_x_peak
 *   5. Rigidity modulus:                   eta = (8 * pi * I / a^4) * (l / T^2)  (Dynes/cm^2)
 */
import {
  dynesPerCm2ToPa,
  propagatePowerLaw,
  standardErrorOfMean,
  type PropagatedUncertainty
} from '../../core/physics/index.js';

export interface TorsionalParams {
  readonly lengthCm: number;
  readonly discMassG: number;
  readonly discRadiusCm: number;
  readonly wireRadiusCm: number;
  readonly nOscillations: number;
  readonly referenceEtaCGS?: number;
}

export const EXP01_DEFAULTS: Required<TorsionalParams> = {
  lengthCm: 80.0,
  discMassG: 1000.0,
  discRadiusCm: 7.5,
  wireRadiusCm: 0.046,
  nOscillations: 5,
  // Exact CGS rigidity modulus consistent with handbook's I=28125, l=80, a=0.046, T=2.451 s
  referenceEtaCGS: 2.1023e12
};

export interface ErrorClassBin {
  readonly label: string;
  readonly xMin: number;
  readonly xMax: number;
  readonly midpoint: number;
  readonly count: number;
  readonly meanError: number;
}

export interface TorsionalAnalysis {
  readonly count: number;
  readonly meanPeriodSec: number;
  readonly peakClassIndex: number;
  readonly peakClassErrorSec: number;
  readonly estimatedPeriodSec: number;
  readonly periodStdErrorSec: number;
  readonly momentOfInertiaCGS: number;
  readonly wireRadiusFourthCm4: number;
  readonly rigidityModulusCGS: number;
  readonly rigidityModulusSI: number;
  readonly uncertaintyCGS: PropagatedUncertainty;
  readonly bins: readonly ErrorClassBin[];
}

export function computeMomentOfInertia(discMassG: number, discRadiusCm: number): number {
  if (
    !Number.isFinite(discMassG) ||
    !Number.isFinite(discRadiusCm) ||
    discMassG <= 0 ||
    discRadiusCm <= 0
  ) {
    return Number.NaN;
  }
  return 0.5 * discMassG * discRadiusCm * discRadiusCm;
}

export function computeTorsionalConstant(
  etaCGS: number,
  wireRadiusCm: number,
  lengthCm: number
): number {
  if (
    !Number.isFinite(etaCGS) ||
    !Number.isFinite(wireRadiusCm) ||
    !Number.isFinite(lengthCm) ||
    etaCGS <= 0 ||
    wireRadiusCm <= 0 ||
    lengthCm <= 0
  ) {
    return Number.NaN;
  }
  return (Math.PI * etaCGS * Math.pow(wireRadiusCm, 4)) / (2 * lengthCm);
}

/**
 * Handbook period formula: T = 2 * pi * sqrt(I / C)
 */
export function computePeriodFromIC(
  momentOfInertiaCGS: number,
  torsionalConstantC: number
): number {
  if (
    !Number.isFinite(momentOfInertiaCGS) ||
    !Number.isFinite(torsionalConstantC) ||
    momentOfInertiaCGS <= 0 ||
    torsionalConstantC <= 0
  ) {
    return Number.NaN;
  }
  return 2 * Math.PI * Math.sqrt(momentOfInertiaCGS / torsionalConstantC);
}

export function computeModelPeriod(params: TorsionalParams): number {
  const I = computeMomentOfInertia(params.discMassG, params.discRadiusCm);
  const eta = params.referenceEtaCGS ?? EXP01_DEFAULTS.referenceEtaCGS;
  const C = computeTorsionalConstant(eta, params.wireRadiusCm, params.lengthCm);
  return computePeriodFromIC(I, C);
}

export function computeRigidityModulusCGS(
  momentOfInertiaCGS: number,
  lengthCm: number,
  wireRadiusCm: number,
  periodSec: number
): number {
  if (
    !Number.isFinite(momentOfInertiaCGS) ||
    !Number.isFinite(lengthCm) ||
    !Number.isFinite(wireRadiusCm) ||
    !Number.isFinite(periodSec) ||
    momentOfInertiaCGS <= 0 ||
    lengthCm <= 0 ||
    wireRadiusCm <= 0 ||
    periodSec <= 0
  ) {
    return Number.NaN;
  }
  const a4 = Math.pow(wireRadiusCm, 4);
  return ((8 * Math.PI * momentOfInertiaCGS) / a4) * (lengthCm / (periodSec * periodSec));
}

export function computePeriodFromTimedOscillations(
  totalTimeSec: number,
  nOscillations: number
): number {
  if (
    !Number.isFinite(totalTimeSec) ||
    !Number.isFinite(nOscillations) ||
    totalTimeSec <= 0 ||
    nOscillations <= 0
  ) {
    return Number.NaN;
  }
  return totalTimeSec / nOscillations;
}

/**
 * Perform the complete handbook Gaussian Error Analysis on an array of single-oscillation periods x_i (s).
 */
export function analyzeTorsionalPeriods(
  periodsSec: readonly number[],
  params: TorsionalParams
): TorsionalAnalysis {
  const valid = periodsSec.filter((x) => Number.isFinite(x) && x > 0);
  const I = computeMomentOfInertia(params.discMassG, params.discRadiusCm);
  const a4 =
    Number.isFinite(params.wireRadiusCm) && params.wireRadiusCm > 0
      ? Math.pow(params.wireRadiusCm, 4)
      : Number.NaN;

  if (valid.length === 0 || !Number.isFinite(I) || !Number.isFinite(a4)) {
    return {
      count: 0,
      meanPeriodSec: Number.NaN,
      peakClassIndex: -1,
      peakClassErrorSec: Number.NaN,
      estimatedPeriodSec: Number.NaN,
      periodStdErrorSec: Number.NaN,
      momentOfInertiaCGS: I,
      wireRadiusFourthCm4: a4,
      rigidityModulusCGS: Number.NaN,
      rigidityModulusSI: Number.NaN,
      uncertaintyCGS: { absError: Number.NaN, relError: Number.NaN, pctError: Number.NaN },
      bins: []
    };
  }

  const meanPeriodSec = valid.reduce((a, b) => a + b, 0) / valid.length;
  const residuals = valid.map((x) => meanPeriodSec - x); // Handbook: Δx_i = x̄ - x_i

  const edges = [-0.07, -0.05, -0.03, -0.01, 0.01, 0.03, 0.05, 0.07];
  const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const bucketVals: number[][] = Array.from({ length: 7 }, () => []);

  for (const r of residuals) {
    let idx = -1;
    for (let i = 0; i < 7; i++) {
      const lo = edges[i] as number;
      const hi = edges[i + 1] as number;
      if (r >= lo && r < hi) {
        idx = i;
        break;
      }
    }
    if (idx === -1) idx = r < (edges[0] as number) ? 0 : 6;
    bucketVals[idx]?.push(r);
  }

  const bins: ErrorClassBin[] = bucketVals.map((vals, i) => {
    const lo = edges[i] as number;
    const hi = edges[i + 1] as number;
    const mid = Number(((lo + hi) / 2).toFixed(3));
    const meanErr = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : mid;
    return {
      label: `${roman[i]} (${lo.toFixed(2)} to ${hi >= 0 ? '+' : ''}${hi.toFixed(2)} s)`,
      xMin: lo,
      xMax: hi,
      midpoint: mid,
      count: vals.length,
      meanError: meanErr
    };
  });

  let peakClassIndex = 0;
  for (let i = 1; i < bins.length; i++) {
    if ((bins[i]?.count ?? 0) > (bins[peakClassIndex]?.count ?? 0)) {
      peakClassIndex = i;
    }
  }

  const peakClassErrorSec = bins[peakClassIndex]?.meanError ?? 0;
  const estimatedPeriodSec = valid.length >= 5 ? meanPeriodSec + peakClassErrorSec : meanPeriodSec;
  const sem = standardErrorOfMean(valid);
  const periodStdErrorSec = Number.isFinite(sem) ? Math.max(sem, 0.004) : 0.01;

  const rigidityModulusCGS = computeRigidityModulusCGS(
    I,
    params.lengthCm,
    params.wireRadiusCm,
    estimatedPeriodSec
  );
  const rigidityModulusSI = dynesPerCm2ToPa(rigidityModulusCGS);

  // Propagated uncertainty: δM = 1 g, δR = 0.05 cm, δl = 0.1 cm, δa = 0.0005 cm (0.5 LC), δT = periodStdErrorSec
  const uncertaintyCGS = propagatePowerLaw(rigidityModulusCGS, [
    { value: params.discMassG, uncertainty: 1.0, power: 1 },
    { value: params.discRadiusCm, uncertainty: 0.05, power: 2 },
    { value: params.lengthCm, uncertainty: 0.1, power: 1 },
    { value: params.wireRadiusCm, uncertainty: 0.0005, power: -4 },
    { value: estimatedPeriodSec, uncertainty: periodStdErrorSec, power: -2 }
  ]);

  return {
    count: valid.length,
    meanPeriodSec,
    peakClassIndex,
    peakClassErrorSec,
    estimatedPeriodSec,
    periodStdErrorSec,
    momentOfInertiaCGS: I,
    wireRadiusFourthCm4: a4,
    rigidityModulusCGS,
    rigidityModulusSI,
    uncertaintyCGS,
    bins
  };
}
