/**
 * Experiment 06: Numerical Aperture — Pure Physics Module
 * Zero DOM or Three.js dependencies.
 */
import { linearRegression } from '../../core/physics/index.js';

export interface NaParams {
  readonly nCore: number;
  readonly nClad: number;
  readonly distanceLMm: number;
}

export const EXP06_DEFAULTS: NaParams = {
  nCore: 1.49,
  nClad: 1.404,
  distanceLMm: 20
};

export function computeTheoreticalNA(nCore: number, nClad: number): number {
  if (!Number.isFinite(nCore) || !Number.isFinite(nClad) || nCore <= nClad || nClad <= 0) {
    return Number.NaN;
  }
  return Math.sqrt(nCore * nCore - nClad * nClad);
}

export function computeExperimentalNA(widthWMm: number, distanceLMm: number): number {
  if (
    !Number.isFinite(widthWMm) ||
    !Number.isFinite(distanceLMm) ||
    widthWMm <= 0 ||
    distanceLMm <= 0
  ) {
    return Number.NaN;
  }
  return widthWMm / Math.sqrt(4 * distanceLMm * distanceLMm + widthWMm * widthWMm);
}

export function computeConeWidthWMm(na: number, distanceLMm: number): number {
  if (
    !Number.isFinite(na) ||
    !Number.isFinite(distanceLMm) ||
    na <= 0 ||
    na >= 1 ||
    distanceLMm <= 0
  ) {
    return Number.NaN;
  }
  return (2 * distanceLMm * na) / Math.sqrt(1 - na * na);
}

export function computeAcceptanceAngleDeg(na: number): number {
  if (!Number.isFinite(na) || na < 0 || na > 1) return Number.NaN;
  return (Math.asin(na) * 180) / Math.PI;
}

export function computeFractionalIndexChange(nCore: number, nClad: number): number {
  if (!Number.isFinite(nCore) || !Number.isFinite(nClad) || nCore <= 0 || nCore <= nClad) {
    return Number.NaN;
  }
  return (nCore - nClad) / nCore;
}

export interface NaTrial {
  readonly distanceLMm: number;
  readonly widthWMm: number;
  readonly na: number;
  readonly acceptanceAngleDeg: number;
}

export function analyzeNaTrials(trials: readonly NaTrial[]): {
  readonly meanNA: number;
  readonly meanAngleDeg: number;
  readonly slopeWOverL: number;
  readonly r2: number;
} {
  if (trials.length === 0) {
    return {
      meanNA: Number.NaN,
      meanAngleDeg: Number.NaN,
      slopeWOverL: Number.NaN,
      r2: Number.NaN
    };
  }
  const meanNA = trials.reduce((a, t) => a + t.na, 0) / trials.length;
  const meanAngleDeg = computeAcceptanceAngleDeg(meanNA);
  if (trials.length < 2) {
    return { meanNA, meanAngleDeg, slopeWOverL: Number.NaN, r2: Number.NaN };
  }
  const reg = linearRegression(
    trials.map((t) => t.distanceLMm),
    trials.map((t) => t.widthWMm)
  );
  return { meanNA, meanAngleDeg, slopeWOverL: reg.slope, r2: reg.r2 };
}

export function generateHandbookNaSample(naTarget = 0.4988): readonly NaTrial[] {
  const distances = [10, 15, 20, 25, 30];
  return distances.map((L) => {
    const W = Number(computeConeWidthWMm(naTarget, L).toFixed(2));
    const na = computeExperimentalNA(W, L);
    return {
      distanceLMm: L,
      widthWMm: W,
      na,
      acceptanceAngleDeg: computeAcceptanceAngleDeg(na)
    };
  });
}
