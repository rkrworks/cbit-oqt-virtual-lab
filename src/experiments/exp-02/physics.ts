/**
 * Experiment 02: Newton's Rings — Pure Physics Module
 * Zero DOM or Three.js dependencies.
 */
import { linearRegression } from '../../core/physics/index.js';

export interface NewtonParams {
  readonly radiusOfCurvatureCm: number;
  readonly wavelengthA: number;
  readonly ringOrder: number;
  readonly microscopeOffsetCm: number;
}

export const EXP02_DEFAULTS: NewtonParams = {
  radiusOfCurvatureCm: 100.12,
  wavelengthA: 5893,
  ringOrder: 10,
  microscopeOffsetCm: 0
};

export function angstromToCm(wavelengthA: number): number {
  if (!Number.isFinite(wavelengthA) || wavelengthA <= 0) return Number.NaN;
  return wavelengthA * 1e-8;
}

export function computeRingDiameterFromSidesCm(leftCm: number, rightCm: number): number {
  if (!Number.isFinite(leftCm) || !Number.isFinite(rightCm)) return Number.NaN;
  return Math.abs(leftCm - rightCm);
}

export function computeDarkRingDiameterCm(
  orderN: number,
  radiusCm: number,
  wavelengthA: number
): number {
  if (!Number.isFinite(orderN) || !Number.isFinite(radiusCm) || !Number.isFinite(wavelengthA)) {
    return Number.NaN;
  }
  if (orderN < 0 || radiusCm <= 0 || wavelengthA <= 0) return Number.NaN;
  const lambdaCm = angstromToCm(wavelengthA);
  return Math.sqrt(4 * orderN * lambdaCm * radiusCm);
}

export interface RingObservation {
  readonly orderN: number;
  readonly diameterCm: number;
}

export interface NewtonRegressionAnalysis {
  readonly slopeCm2: number;
  readonly interceptCm2: number;
  readonly r2: number;
  readonly radiusCm: number;
  readonly count: number;
}

export function analyzeNewtonRings(
  observations: readonly RingObservation[],
  wavelengthA: number
): NewtonRegressionAnalysis {
  const lambdaCm = angstromToCm(wavelengthA);
  if (!Number.isFinite(lambdaCm) || observations.length < 2) {
    return {
      slopeCm2: Number.NaN,
      interceptCm2: Number.NaN,
      r2: Number.NaN,
      radiusCm: Number.NaN,
      count: observations.length
    };
  }
  const xs = observations.map((o) => o.orderN);
  const ys = observations.map((o) => o.diameterCm * o.diameterCm);
  const reg = linearRegression(xs, ys);
  const radiusCm = Number.isFinite(reg.slope) ? reg.slope / (4 * lambdaCm) : Number.NaN;
  return {
    slopeCm2: reg.slope,
    interceptCm2: reg.intercept,
    r2: reg.r2,
    radiusCm,
    count: observations.length
  };
}

export function generateHandbookNewtonSample(
  wavelengthA = 5893,
  radiusCm = 100.12
): readonly RingObservation[] {
  const orders = [2, 4, 6, 8, 10, 12, 14, 16, 18];
  return orders.map((n) => ({
    orderN: n,
    diameterCm: Number(computeDarkRingDiameterCm(n, radiusCm, wavelengthA).toFixed(4))
  }));
}
