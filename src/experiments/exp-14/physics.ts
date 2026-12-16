export interface DoubleSlitParams {
  readonly wavelengthNm: number;
  readonly slitSeparationMm: number;
  readonly slitWidthMm: number;
  readonly screenDistanceMm: number;
}

export const EXP14_DEFAULTS: DoubleSlitParams = {
  wavelengthNm: 650,
  slitSeparationMm: 0.4,
  slitWidthMm: 0.1,
  screenDistanceMm: 1000
};

export interface DoubleSlitTrial {
  readonly wavelengthNm: number;
  readonly slitSeparationMm: number;
  readonly slitWidthMm: number;
  readonly screenDistanceMm: number;
  readonly expFringeWidthMm: number;
  readonly theoFringeWidthMm: number;
  readonly centralEnvelopeWidthMm: number;
  readonly firstMissingOrder: number | null;
  readonly percentError: number;
}

/**
 * Theoretical interference fringe width: beta_f = lambda * D / d (in mm).
 */
export function computeFringeWidthMm(
  wavelengthNm: number,
  screenDistanceMm: number,
  slitSeparationMm: number
): number {
  if (!(wavelengthNm > 0) || !(screenDistanceMm > 0) || !(slitSeparationMm > 0)) return Number.NaN;
  return (wavelengthNm * 1e-6 * screenDistanceMm) / slitSeparationMm;
}

/**
 * Central diffraction envelope width between first minima (n = +/-1): W_c = 2 * lambda * D / a (mm).
 */
export function computeCentralEnvelopeWidthMm(
  wavelengthNm: number,
  screenDistanceMm: number,
  slitWidthMm: number
): number {
  if (!(wavelengthNm > 0) || !(screenDistanceMm > 0) || !(slitWidthMm > 0)) return Number.NaN;
  return (2 * wavelengthNm * 1e-6 * screenDistanceMm) / slitWidthMm;
}

/**
 * Combined double-slit intensity: I / I0 = cos^2(gamma) * (sin(beta) / beta)^2
 * where gamma = pi * d * sin(theta) / lambda, beta = pi * a * sin(theta) / lambda.
 */
export function computeDoubleSlitIntensity(screenYMm: number, params: DoubleSlitParams): number {
  const lambdaMm = params.wavelengthNm * 1e-6;
  if (!(lambdaMm > 0) || !(params.screenDistanceMm > 0)) return 0;
  const sinTheta =
    screenYMm /
    Math.sqrt(screenYMm * screenYMm + params.screenDistanceMm * params.screenDistanceMm);
  const gamma = (Math.PI * params.slitSeparationMm * sinTheta) / lambdaMm;
  const beta = (Math.PI * params.slitWidthMm * sinTheta) / lambdaMm;
  const interf = Math.cos(gamma);
  const diffr = Math.abs(beta) < 1e-7 ? 1 : Math.sin(beta) / beta;
  return interf * interf * diffr * diffr;
}

/**
 * Missing order condition m = n * (d / a). Returns first integer missing order when
 * d/a is within 0.08 of an integer >= 2, along with count of bright fringes inside central lobe.
 */
export function computeMissingOrderInfo(
  slitSeparationMm: number,
  slitWidthMm: number
): {
  readonly ratio: number;
  readonly firstMissingOrder: number | null;
  readonly centralBrightCount: number;
} {
  if (!(slitWidthMm > 0) || !(slitSeparationMm > 0)) {
    return { ratio: Number.NaN, firstMissingOrder: null, centralBrightCount: 0 };
  }
  const ratio = slitSeparationMm / slitWidthMm;
  const nearestInt = Math.round(ratio);
  const isIntegerMissing = nearestInt >= 2 && Math.abs(ratio - nearestInt) < 0.08;
  const firstMissingOrder = isIntegerMissing ? nearestInt : null;
  const centralBrightCount = 2 * Math.max(0, Math.ceil(ratio) - 1) + 1;
  return { ratio, firstMissingOrder, centralBrightCount };
}

export function analyzeDoubleSlitTrials(trials: readonly DoubleSlitTrial[]): {
  readonly meanExpFringeMm: number;
  readonly meanTheoFringeMm: number;
  readonly meanErrorPct: number;
} {
  if (trials.length === 0) {
    return {
      meanExpFringeMm: Number.NaN,
      meanTheoFringeMm: Number.NaN,
      meanErrorPct: Number.NaN
    };
  }
  const meanExpFringeMm = trials.reduce((s, t) => s + t.expFringeWidthMm, 0) / trials.length;
  const meanTheoFringeMm = trials.reduce((s, t) => s + t.theoFringeWidthMm, 0) / trials.length;
  const meanErrorPct =
    meanTheoFringeMm > 0
      ? (Math.abs(meanExpFringeMm - meanTheoFringeMm) / meanTheoFringeMm) * 100
      : Number.NaN;
  return { meanExpFringeMm, meanTheoFringeMm, meanErrorPct };
}

/**
 * Handbook worked sample (Exp 14, p.54):
 * lambda = 650 nm, D = 1000 mm, d = 0.40 mm, a = 0.10 mm =>
 * beta_theo = 1.625 mm, beta_exp = 1.630 mm (%Error = 0.31%),
 * W_c = 13.00 mm, missing order m = +/-4 (7 bright fringes inside central envelope).
 */
export function generateHandbookDoubleSlitSample(): readonly DoubleSlitTrial[] {
  const theo = computeFringeWidthMm(650, 1000, 0.4);
  const wc = computeCentralEnvelopeWidthMm(650, 1000, 0.1);
  const exp = 1.63;
  const err = (Math.abs(exp - theo) / theo) * 100;
  return [
    {
      wavelengthNm: 650,
      slitSeparationMm: 0.4,
      slitWidthMm: 0.1,
      screenDistanceMm: 1000,
      expFringeWidthMm: exp,
      theoFringeWidthMm: theo,
      centralEnvelopeWidthMm: wc,
      firstMissingOrder: 4,
      percentError: err
    }
  ];
}
