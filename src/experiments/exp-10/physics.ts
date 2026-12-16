import { linearRegression } from '../../core/physics/regression.js';

export const ELEMENTARY_CHARGE_C = 1.602176634e-19;
export const SPEED_OF_LIGHT_MS = 2.99792458e8;
export const PLANCK_CODATA_JS = 6.62607015e-34;

export interface OpticalFilterSpec {
  readonly index: 1 | 2 | 3;
  readonly name: 'Blue' | 'Green' | 'Orange';
  readonly wavelengthA: number;
  readonly colorHex: string;
}

const DEFAULT_FILTER: OpticalFilterSpec = {
  index: 1,
  name: 'Blue',
  wavelengthA: 4725,
  colorHex: '#2563eb'
};

export const EXP10_FILTERS: readonly OpticalFilterSpec[] = [
  DEFAULT_FILTER,
  { index: 2, name: 'Green', wavelengthA: 5290, colorHex: '#16a34a' },
  { index: 3, name: 'Orange', wavelengthA: 6150, colorHex: '#ea580c' }
];

export interface PlancksParams {
  readonly filterIndex: number;
  readonly biasVoltageV: number;
  readonly lampDistanceCm: number;
  readonly workFunctionEv: number;
}

export const EXP10_DEFAULTS: PlancksParams = {
  filterIndex: 1,
  biasVoltageV: 0.5,
  lampDistanceCm: 15,
  workFunctionEv: 1.85
};

export interface PlancksTrial {
  readonly filterName: string;
  readonly wavelengthA: number;
  readonly frequencyHz: number;
  readonly biasVoltageV: number;
  readonly stoppingPotentialV: number;
  readonly photocurrentUa: number;
  readonly hFromPairJs?: number;
}

export function getFilterSpec(filterIndex: number): OpticalFilterSpec {
  const idx = Math.round(filterIndex);
  return EXP10_FILTERS.find((f) => f.index === idx) ?? DEFAULT_FILTER;
}

export function computePhotonFrequencyHz(wavelengthA: number): number {
  if (!(wavelengthA > 0)) return Number.NaN;
  return SPEED_OF_LIGHT_MS / (wavelengthA * 1e-10);
}

/**
 * Stopping potential magnitude Vs (in V) from Einstein's photoelectric equation:
 * hc / lambda = phi0 + e * Vs => Vs = max(0, hc / (e * lambda) - phi0).
 */
export function computeStoppingPotentialV(wavelengthA: number, workFunctionEv = 1.85): number {
  if (!(wavelengthA > 0)) return Number.NaN;
  const photonEv =
    (PLANCK_CODATA_JS * SPEED_OF_LIGHT_MS) / (wavelengthA * 1e-10 * ELEMENTARY_CHARGE_C);
  return Math.max(0, photonEv - workFunctionEv);
}

/**
 * Saturation photocurrent I_sat (uA) follows inverse-square scaling with lamp distance d:
 * 18.0 uA at d = 15 cm, ~10.13 uA at d = 20 cm (handbook sample inference: I_sat1 > I_sat2).
 */
export function computeSaturationCurrentUa(lampDistanceCm: number): number {
  if (!(lampDistanceCm > 0)) return Number.NaN;
  return 18.0 * Math.pow(15 / lampDistanceCm, 2);
}

/**
 * Photoelectric current I (uA) at applied collector bias V (V) relative to cathode.
 * Current is 0 for retarding voltage V <= -Vs and rises toward I_sat for V > -Vs.
 */
export function computePhotocurrentUa(
  biasVoltageV: number,
  wavelengthA: number,
  lampDistanceCm: number,
  workFunctionEv = 1.85
): number {
  const vs = computeStoppingPotentialV(wavelengthA, workFunctionEv);
  const iSat = computeSaturationCurrentUa(lampDistanceCm);
  if (!Number.isFinite(vs) || !Number.isFinite(iSat)) return Number.NaN;
  if (biasVoltageV <= -vs) return 0;
  return iSat * (1 - Math.exp(-(biasVoltageV + vs) / 0.45));
}

/**
 * Handbook two-wavelength formula (Exp 10, p.37):
 * h = e |V2 - V1| (lambda1 * lambda2) / [c |lambda1 - lambda2|]
 */
export function computePlancksConstantPair(
  lambda1A: number,
  vs1V: number,
  lambda2A: number,
  vs2V: number
): number {
  if (!(lambda1A > 0) || !(lambda2A > 0) || lambda1A === lambda2A) return Number.NaN;
  const l1 = lambda1A * 1e-10;
  const l2 = lambda2A * 1e-10;
  return (
    (ELEMENTARY_CHARGE_C * Math.abs(vs2V - vs1V) * l1 * l2) /
    (SPEED_OF_LIGHT_MS * Math.abs(l1 - l2))
  );
}

export function analyzePlancksTrials(trials: readonly PlancksTrial[]): {
  readonly meanHJs: number;
  readonly regressionHJs: number;
  readonly workFunctionEv: number;
  readonly percentError: number;
} {
  if (trials.length === 0) {
    return {
      meanHJs: Number.NaN,
      regressionHJs: Number.NaN,
      workFunctionEv: Number.NaN,
      percentError: Number.NaN
    };
  }

  // Pairwise estimates across distinct wavelengths
  const pairHs: number[] = [];
  for (let i = 0; i < trials.length; i++) {
    const a = trials[i];
    if (!a) continue;
    for (let j = i + 1; j < trials.length; j++) {
      const b = trials[j];
      if (!b) continue;
      if (a.wavelengthA !== b.wavelengthA) {
        const h = computePlancksConstantPair(
          a.wavelengthA,
          a.stoppingPotentialV,
          b.wavelengthA,
          b.stoppingPotentialV
        );
        if (Number.isFinite(h) && h > 0) pairHs.push(h);
      }
    }
  }

  let regressionHJs = Number.NaN;
  let workFunctionEv = Number.NaN;
  const uniqueFreqCount = new Set(trials.map((t) => Math.round(t.frequencyHz / 1e11))).size;
  if (uniqueFreqCount >= 2) {
    // Plot in 10^14 Hz units so regression slope is numerical and well-conditioned
    const reg = linearRegression(
      trials.map((t) => t.frequencyHz / 1e14),
      trials.map((t) => t.stoppingPotentialV)
    );
    regressionHJs = reg.slope * 1e-14 * ELEMENTARY_CHARGE_C;
    workFunctionEv = Math.max(0, -reg.intercept);
  }

  const meanHJs =
    pairHs.length > 0
      ? pairHs.reduce((acc, v) => acc + v, 0) / pairHs.length
      : Number.isFinite(regressionHJs)
        ? regressionHJs
        : Number.NaN;
  const percentError = Number.isFinite(meanHJs)
    ? (Math.abs(meanHJs - PLANCK_CODATA_JS) / PLANCK_CODATA_JS) * 100
    : Number.NaN;

  return { meanHJs, regressionHJs, workFunctionEv, percentError };
}

/**
 * Handbook illustrative sample dataset (Exp 10, p.37):
 * Blue (4725 A), Green (5290 A), Orange (6150 A) filters consistent with
 * handbook sample h = 6.642e-34 J*s.
 */
export function generateHandbookPlancksSample(): readonly PlancksTrial[] {
  const f0 = EXP10_FILTERS[0] ?? DEFAULT_FILTER;
  const f1 = EXP10_FILTERS[1] ?? DEFAULT_FILTER;
  const f2 = EXP10_FILTERS[2] ?? DEFAULT_FILTER;
  const sampleSpecs: ReadonlyArray<{ filter: OpticalFilterSpec; vs: number; bias: number }> = [
    { filter: f0, vs: 0.775, bias: 0.5 },
    { filter: f1, vs: 0.494, bias: 0.5 },
    { filter: f2, vs: 0.165, bias: 0.5 }
  ];
  return sampleSpecs.map(({ filter, vs, bias }) => ({
    filterName: filter.name,
    wavelengthA: filter.wavelengthA,
    frequencyHz: computePhotonFrequencyHz(filter.wavelengthA),
    biasVoltageV: bias,
    stoppingPotentialV: vs,
    photocurrentUa: Number(computePhotocurrentUa(bias, filter.wavelengthA, 15, 1.85).toFixed(2))
  }));
}
