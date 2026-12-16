/**
 * Experiment 03: Laser Wavelength – Diffraction Grating (Pure Physics)
 * Zero DOM or Three.js dependencies.
 */
import { linearRegression } from '../../core/physics/index.js';

export interface LaserParams {
  readonly wavelengthA: number;
  readonly gratingLinesPerCm: number;
  readonly screenDistanceYCm: number;
  readonly orderN: number;
}

export const EXP03_DEFAULTS: LaserParams = {
  wavelengthA: 6536.1,
  gratingLinesPerCm: 1000,
  screenDistanceYCm: 60,
  orderN: 1
};

export function lpiToLinesPerCm(lpi: number): number {
  if (!Number.isFinite(lpi) || lpi <= 0) return Number.NaN;
  return lpi / 2.54;
}

export function computeGratingElementCm(linesPerCm: number): number {
  if (!Number.isFinite(linesPerCm) || linesPerCm <= 0) return Number.NaN;
  return 1 / linesPerCm;
}

export function computeSpotHalfDistanceCm(
  orderN: number,
  linesPerCm: number,
  wavelengthA: number,
  screenDistanceYCm: number
): {
  readonly xCm: number;
  readonly twoXCm: number;
  readonly sinTheta: number;
  readonly thetaDeg: number;
} {
  if (
    !Number.isFinite(orderN) ||
    !Number.isFinite(linesPerCm) ||
    !Number.isFinite(wavelengthA) ||
    !Number.isFinite(screenDistanceYCm) ||
    orderN <= 0 ||
    linesPerCm <= 0 ||
    wavelengthA <= 0 ||
    screenDistanceYCm <= 0
  ) {
    return { xCm: Number.NaN, twoXCm: Number.NaN, sinTheta: Number.NaN, thetaDeg: Number.NaN };
  }

  const sinTheta = orderN * linesPerCm * (wavelengthA * 1e-8);
  if (sinTheta >= 1) {
    return { xCm: Number.NaN, twoXCm: Number.NaN, sinTheta: Number.NaN, thetaDeg: Number.NaN };
  }
  const cosTheta = Math.sqrt(1 - sinTheta * sinTheta);
  const tanTheta = sinTheta / cosTheta;
  const xCm = screenDistanceYCm * tanTheta;
  const thetaDeg = (Math.asin(sinTheta) * 180) / Math.PI;
  return { xCm, twoXCm: 2 * xCm, sinTheta, thetaDeg };
}

export function computeLaserWavelengthA(
  twoXCm: number,
  screenDistanceYCm: number,
  linesPerCm: number,
  orderN: number
): { readonly sinTheta: number; readonly wavelengthA: number; readonly wavelengthNm: number } {
  if (
    !Number.isFinite(twoXCm) ||
    !Number.isFinite(screenDistanceYCm) ||
    !Number.isFinite(linesPerCm) ||
    !Number.isFinite(orderN) ||
    twoXCm <= 0 ||
    screenDistanceYCm <= 0 ||
    linesPerCm <= 0 ||
    orderN <= 0
  ) {
    return { sinTheta: Number.NaN, wavelengthA: Number.NaN, wavelengthNm: Number.NaN };
  }

  const xCm = twoXCm / 2;
  const sinTheta = xCm / Math.sqrt(xCm * xCm + screenDistanceYCm * screenDistanceYCm);
  const wavelengthA = (sinTheta / (linesPerCm * orderN)) * 1e8;
  return { sinTheta, wavelengthA, wavelengthNm: wavelengthA / 10 };
}

export interface LaserTrial {
  readonly orderN: number;
  readonly yCm: number;
  readonly twoXCm: number;
  readonly sinTheta: number;
  readonly wavelengthA: number;
}

export function analyzeLaserTrials(trials: readonly LaserTrial[]): {
  readonly meanWavelengthA: number;
  readonly regressionSlope: number;
  readonly r2: number;
} {
  if (trials.length === 0) {
    return { meanWavelengthA: Number.NaN, regressionSlope: Number.NaN, r2: Number.NaN };
  }
  const meanWavelengthA = trials.reduce((acc, t) => acc + t.wavelengthA, 0) / trials.length;
  if (trials.length < 2) {
    return { meanWavelengthA, regressionSlope: Number.NaN, r2: Number.NaN };
  }
  const reg = linearRegression(
    trials.map((t) => t.orderN),
    trials.map((t) => t.sinTheta)
  );
  return { meanWavelengthA, regressionSlope: reg.slope, r2: reg.r2 };
}

export function generateHandbookLaserSample(
  linesPerCm = 1000,
  wavelengthA = 6536.1
): readonly LaserTrial[] {
  const pairs: Array<[number, number]> = [
    [1, 50],
    [1, 60],
    [1, 70],
    [2, 50],
    [2, 60],
    [2, 70]
  ];
  return pairs
    .map(([n, y]) => {
      const spot = computeSpotHalfDistanceCm(n, linesPerCm, wavelengthA, y);
      const twoXCm = Number(spot.twoXCm.toFixed(2));
      const calc = computeLaserWavelengthA(twoXCm, y, linesPerCm, n);
      return {
        orderN: n,
        yCm: y,
        twoXCm,
        sinTheta: calc.sinTheta,
        wavelengthA: calc.wavelengthA
      };
    })
    .filter((r) => Number.isFinite(r.wavelengthA));
}
