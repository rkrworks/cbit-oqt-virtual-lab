/**
 * Pure uncertainty propagation helpers (quadrature for power-law & additive formulas).
 * Zero DOM or Three.js dependencies.
 */

export interface PowerLawTerm {
  readonly value: number;
  readonly uncertainty: number;
  readonly power: number;
}

export interface PropagatedUncertainty {
  readonly absError: number;
  readonly relError: number;
  readonly pctError: number;
}

/**
 * Propagate independent uncertainties in quadrature for f = k * Π (x_i ^ p_i):
 *   δf / |f| = sqrt( Σ (p_i * δx_i / x_i)^2 )
 */
export function propagatePowerLaw(
  resultValue: number,
  terms: readonly PowerLawTerm[]
): PropagatedUncertainty {
  if (!Number.isFinite(resultValue)) {
    return { absError: Number.NaN, relError: Number.NaN, pctError: Number.NaN };
  }

  let relSq = 0;
  for (const term of terms) {
    if (
      !Number.isFinite(term.value) ||
      !Number.isFinite(term.uncertainty) ||
      !Number.isFinite(term.power)
    ) {
      return { absError: Number.NaN, relError: Number.NaN, pctError: Number.NaN };
    }
    if (term.uncertainty < 0) {
      return { absError: Number.NaN, relError: Number.NaN, pctError: Number.NaN };
    }
    if (term.uncertainty === 0 || term.power === 0) continue;
    if (term.value === 0) {
      return { absError: Number.NaN, relError: Number.NaN, pctError: Number.NaN };
    }
    const frac = (term.power * term.uncertainty) / Math.abs(term.value);
    relSq += frac * frac;
  }

  const relError = Math.sqrt(relSq);
  const absError = Math.abs(resultValue) * relError;
  return {
    absError,
    relError,
    pctError: relError * 100
  };
}

/**
 * Combine independent absolute uncertainties in quadrature: sqrt(Σ δ_i^2).
 */
export function combineQuadrature(uncertainties: readonly number[]): number {
  let sumSq = 0;
  for (const u of uncertainties) {
    if (!Number.isFinite(u) || u < 0) return Number.NaN;
    sumSq += u * u;
  }
  return Math.sqrt(sumSq);
}

/**
 * Standard error of the mean for a sample array: s / sqrt(N).
 */
export function standardErrorOfMean(values: readonly number[]): number {
  const n = values.length;
  if (n < 2) return Number.NaN;
  for (const v of values) {
    if (!Number.isFinite(v)) return Number.NaN;
  }
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const variance = values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (n - 1);
  return Math.sqrt(variance / n);
}
