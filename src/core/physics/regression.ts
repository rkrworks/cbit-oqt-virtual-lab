/**
 * Pure Ordinary Least Squares (OLS) linear regression: slope, intercept, R^2, slope standard error.
 * Zero DOM or Three.js dependencies.
 */

export interface RegressionResult {
  readonly slope: number;
  readonly intercept: number;
  readonly r2: number;
  readonly slopeSE: number;
  readonly n: number;
}

const NAN_RESULT: RegressionResult = {
  slope: Number.NaN,
  intercept: Number.NaN,
  r2: Number.NaN,
  slopeSE: Number.NaN,
  n: 0
};

export function linearRegression(xs: readonly number[], ys: readonly number[]): RegressionResult {
  if (xs.length !== ys.length || xs.length < 2) {
    return { ...NAN_RESULT, n: Math.min(xs.length, ys.length) };
  }

  const n = xs.length;
  for (let i = 0; i < n; i++) {
    const x = xs[i];
    const y = ys[i];
    if (x === undefined || y === undefined || !Number.isFinite(x) || !Number.isFinite(y)) {
      return { ...NAN_RESULT, n };
    }
  }

  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;

  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    const dx = (xs[i] as number) - meanX;
    const dy = (ys[i] as number) - meanY;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }

  if (sxx === 0) {
    return { ...NAN_RESULT, n };
  }

  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;

  let ssRes = 0;
  for (let i = 0; i < n; i++) {
    const pred = slope * (xs[i] as number) + intercept;
    const err = (ys[i] as number) - pred;
    ssRes += err * err;
  }

  const r2 = syy === 0 ? 1 : Math.max(0, 1 - ssRes / syy);
  const slopeSE = n > 2 ? Math.sqrt(ssRes / (n - 2) / sxx) : 0;

  return { slope, intercept, r2, slopeSE, n };
}
