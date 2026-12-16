export const PLANCK_JS = 6.62607015e-34;
export const HBAR_JS = PLANCK_JS / (2 * Math.PI);
export const ELECTRON_MASS_KG = 9.1093837015e-31;
export const ELECTRON_CHARGE_J_PER_EV = 1.602176634e-19;

export interface PotentialBoxParams {
  readonly boxWidthNm: number;
  readonly quantumNumberN: number;
  readonly gridPointsN: number;
  readonly massMultiplier: number;
}

export const EXP15_DEFAULTS: PotentialBoxParams = {
  boxWidthNm: 1.0,
  quantumNumberN: 1,
  gridPointsN: 40,
  massMultiplier: 1.0
};

export interface EigenstateResult {
  readonly n: number;
  readonly analyticalEnergyEv: number;
  readonly numericalEnergyEv: number;
  readonly percentError: number;
  readonly interiorNodes: number;
  readonly xNm: readonly number[];
  readonly psiNorm: readonly number[]; // in nm^(-1/2)
  readonly probDensityPerNm: readonly number[]; // |psi|^2 in nm^(-1)
}

/**
 * Exact analytical energy eigenvalue (in eV) for 1D infinite potential well:
 * E_n = n^2 h^2 / (8 m L^2) / e.
 */
export function computeAnalyticalEnergyEv(
  n: number,
  boxWidthNm: number,
  massMultiplier = 1.0
): number {
  if (!(n >= 1) || !(boxWidthNm > 0) || !(massMultiplier > 0)) return Number.NaN;
  const lM = boxWidthNm * 1e-9;
  const mKg = massMultiplier * ELECTRON_MASS_KG;
  const eJoules = (n * n * PLANCK_JS * PLANCK_JS) / (8 * mKg * lM * lM);
  return eJoules / ELECTRON_CHARGE_J_PER_EV;
}

/**
 * Analytical normalized wavefunction psi_n(x) = sqrt(2/L) * sin(n*pi*x/L) (in nm^-1/2).
 */
export function evaluateAnalyticalPsi(n: number, xNm: number, boxWidthNm: number): number {
  if (!(boxWidthNm > 0) || xNm <= 0 || xNm >= boxWidthNm) return 0;
  return Math.sqrt(2 / boxWidthNm) * Math.sin((n * Math.PI * xNm) / boxWidthNm);
}

/**
 * Computes cyclic Jacobi eigenvalues/eigenvectors of a real symmetric N x N matrix.
 * Used to solve the finite-difference Hamiltonian H psi = E psi faithfully in pure TypeScript,
 * matching scipy.linalg.eigh(H).
 */
function jacobiSymmetricEigen(
  matrix: Float64Array,
  n: number
): {
  readonly values: Float64Array;
  readonly vectors: Float64Array; // column j is stored at col*n + row
} {
  const a = new Float64Array(matrix);
  const v = new Float64Array(n * n);
  for (let i = 0; i < n; i++) v[i * n + i] = 1;

  const maxSweeps = 35;
  const eps = 1e-12;
  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let maxOff = 0;
    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        const val = Math.abs(a[p * n + q] ?? 0);
        if (val > maxOff) maxOff = val;
      }
    }
    if (maxOff < eps) break;

    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = a[p * n + q] ?? 0;
        if (Math.abs(apq) < eps) continue;
        const app = a[p * n + p] ?? 0;
        const aqq = a[q * n + q] ?? 0;
        const tau = (aqq - app) / (2 * apq);
        const t =
          tau >= 0 ? 1 / (tau + Math.sqrt(1 + tau * tau)) : -1 / (-tau + Math.sqrt(1 + tau * tau));
        const c = 1 / Math.sqrt(1 + t * t);
        const s = t * c;

        a[p * n + p] = app - t * apq;
        a[q * n + q] = aqq + t * apq;
        a[p * n + q] = 0;
        a[q * n + p] = 0;

        for (let r = 0; r < n; r++) {
          if (r === p || r === q) continue;
          const arp = a[r * n + p] ?? 0;
          const arq = a[r * n + q] ?? 0;
          const newArp = c * arp - s * arq;
          const newArq = s * arp + c * arq;
          a[r * n + p] = newArp;
          a[p * n + r] = newArp;
          a[r * n + q] = newArq;
          a[q * n + r] = newArq;
        }

        for (let r = 0; r < n; r++) {
          const vrp = v[p * n + r] ?? 0;
          const vrq = v[q * n + r] ?? 0;
          v[p * n + r] = c * vrp - s * vrq;
          v[q * n + r] = s * vrp + c * vrq;
        }
      }
    }
  }

  const values = new Float64Array(n);
  for (let i = 0; i < n; i++) values[i] = a[i * n + i] ?? 0;
  return { values, vectors: v };
}

/**
 * Solves the 1D infinite potential well finite-difference Hamiltonian H*psi = E*psi
 * for levels 1..maxState, returning sorted eV eigenvalues & trapezoidally normalized eigenfunctions.
 */
export function solveFiniteDifference1DBox(
  params: PotentialBoxParams,
  maxState = 5
): readonly EigenstateResult[] {
  const N = Math.max(12, Math.min(64, Math.round(params.gridPointsN)));
  const L_nm = Math.max(0.1, params.boxWidthNm);
  const dxNm = L_nm / (N + 1);
  const dxM = dxNm * 1e-9;
  const mKg = Math.max(0.1, params.massMultiplier) * ELECTRON_MASS_KG;

  // Off-diagonal scale (hbar^2 / (2 m dx^2)) converted to eV for clean numerical conditioning
  const hoppingEv = (HBAR_JS * HBAR_JS) / (2 * mKg * dxM * dxM * ELECTRON_CHARGE_J_PER_EV);
  const diagEv = 2 * hoppingEv;

  const H = new Float64Array(N * N);
  for (let i = 0; i < N; i++) {
    H[i * N + i] = diagEv;
    if (i + 1 < N) {
      H[i * N + (i + 1)] = -hoppingEv;
      H[(i + 1) * N + i] = -hoppingEv;
    }
  }

  const { values, vectors } = jacobiSymmetricEigen(H, N);
  const order = Array.from({ length: N }, (_, idx) => idx).sort(
    (ia, ib) => (values[ia] ?? 0) - (values[ib] ?? 0)
  );

  const count = Math.min(maxState, N);
  const results: EigenstateResult[] = [];

  for (let k = 0; k < count; k++) {
    const col = order[k] ?? 0;
    const n = k + 1;
    const numericalEnergyEv = values[col] ?? 0;
    const analyticalEnergyEv = computeAnalyticalEnergyEv(n, L_nm, params.massMultiplier);
    const percentError =
      analyticalEnergyEv > 0
        ? (Math.abs(numericalEnergyEv - analyticalEnergyEv) / analyticalEnergyEv) * 100
        : 0;

    // Extract interior eigenvector and enforce positive first lobe sign
    const rawInterior = Array.from({ length: N }, (_, row) => vectors[col * N + row] ?? 0);
    const firstNonZero = rawInterior[0] ?? 0;
    const signFlip = firstNonZero < 0 ? -1 : 1;

    const fullXNm: number[] = [0];
    const fullRawPsi: number[] = [0];
    for (let i = 0; i < N; i++) {
      fullXNm.push((i + 1) * dxNm);
      fullRawPsi.push((rawInterior[i] ?? 0) * signFlip);
    }
    fullXNm.push(L_nm);
    fullRawPsi.push(0);

    // Trapezoidal normalization integral sum |psi|^2 dx
    let integral = 0;
    for (let i = 0; i < fullRawPsi.length - 1; i++) {
      const y0 = fullRawPsi[i] ?? 0;
      const y1 = fullRawPsi[i + 1] ?? 0;
      integral += 0.5 * (y0 * y0 + y1 * y1) * dxNm;
    }
    const normFactor = integral > 0 ? 1 / Math.sqrt(integral) : 1;
    const psiNorm = fullRawPsi.map((v) => v * normFactor);
    const probDensityPerNm = psiNorm.map((v) => v * v);

    results.push({
      n,
      analyticalEnergyEv,
      numericalEnergyEv,
      percentError,
      interiorNodes: n - 1,
      xNm: fullXNm,
      psiNorm,
      probDensityPerNm
    });
  }

  return results;
}

export function generateHandbookPotentialBoxSample(
  params: PotentialBoxParams = EXP15_DEFAULTS
): readonly EigenstateResult[] {
  return solveFiniteDifference1DBox(params, 5);
}
