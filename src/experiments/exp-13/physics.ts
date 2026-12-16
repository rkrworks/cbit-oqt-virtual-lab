export const SODIUM_WAVELENGTH_A = 5893;

export interface SingleSlitParams {
  readonly slitWidthMm: number;
  readonly wavelengthA: number;
  readonly diffractionOrderN: number;
}

export const EXP13_DEFAULTS: SingleSlitParams = {
  slitWidthMm: 0.15,
  wavelengthA: SODIUM_WAVELENGTH_A,
  diffractionOrderN: 1
};

export interface SingleSlitTrial {
  readonly orderN: number;
  readonly leftDeg: number;
  readonly rightDeg: number;
  readonly thetaDeg: number;
  readonly slitWidthCm: number;
  readonly verifiedWavelengthA: number;
}

/**
 * Computes diffraction dark minimum angle theta (deg) from e * sin(theta_n) = n * lambda.
 */
export function computeSingleSlitMinimumDeg(
  slitWidthMm: number,
  wavelengthA: number,
  orderN: number
): number {
  const eCm = slitWidthMm / 10;
  const lambdaCm = wavelengthA * 1e-8;
  if (!(eCm > 0) || !(lambdaCm > 0) || !(orderN >= 1)) return Number.NaN;
  const ratio = (orderN * lambdaCm) / eCm;
  if (ratio >= 1) return Number.NaN;
  return (Math.asin(ratio) * 180) / Math.PI;
}

/**
 * Handbook formula: e = n * lambda / sin(theta_n) in cm (lambda = 5.893e-5 cm).
 */
export function computeSlitWidthCm(orderN: number, wavelengthA: number, thetaDeg: number): number {
  const thetaRad = (thetaDeg * Math.PI) / 180;
  const s = Math.sin(thetaRad);
  if (!(s > 0) || !(orderN >= 1) || !(wavelengthA > 0)) return Number.NaN;
  return (orderN * wavelengthA * 1e-8) / s;
}

/**
 * Handbook Result Line (p.51): wavelength lambda (A) = (e * sin(theta_n) / n) * 1e8.
 */
export function computeVerifiedWavelengthA(
  slitWidthCm: number,
  orderN: number,
  thetaDeg: number
): number {
  const thetaRad = (thetaDeg * Math.PI) / 180;
  const s = Math.sin(thetaRad);
  if (!(s > 0) || !(orderN >= 1) || !(slitWidthCm > 0)) return Number.NaN;
  return ((slitWidthCm * s) / orderN) * 1e8;
}

/**
 * Fraunhofer single-slit normalized intensity I/I0 = (sin(beta) / beta)^2
 * where beta = pi * e * sin(theta) / lambda.
 */
export function computeSingleSlitIntensity(
  thetaDeg: number,
  slitWidthMm: number,
  wavelengthA: number
): number {
  const thetaRad = (thetaDeg * Math.PI) / 180;
  const eM = slitWidthMm * 1e-3;
  const lambdaM = wavelengthA * 1e-10;
  if (!(eM > 0) || !(lambdaM > 0)) return 0;
  const beta = (Math.PI * eM * Math.sin(thetaRad)) / lambdaM;
  if (Math.abs(beta) < 1e-7) return 1;
  const ratio = Math.sin(beta) / beta;
  return ratio * ratio;
}

export function formatDegMinExp13(deg: number): string {
  if (!Number.isFinite(deg)) return '—';
  const sign = deg < 0 ? '-' : '';
  const abs = Math.abs(deg);
  const d = Math.floor(abs);
  const m = Math.round((abs - d) * 60);
  if (m === 60) return `${sign}${d + 1}° 00'`;
  return `${sign}${d}° ${String(m).padStart(2, '0')}'`;
}

export function analyzeSingleSlitTrials(trials: readonly SingleSlitTrial[]): {
  readonly meanSlitWidthCm: number;
  readonly meanWavelengthA: number;
} {
  if (trials.length === 0) {
    return { meanSlitWidthCm: Number.NaN, meanWavelengthA: Number.NaN };
  }
  const meanSlitWidthCm = trials.reduce((s, t) => s + t.slitWidthCm, 0) / trials.length;
  const meanWavelengthA = trials.reduce((s, t) => s + t.verifiedWavelengthA, 0) / trials.length;
  return { meanSlitWidthCm, meanWavelengthA };
}

/**
 * Handbook sample observation table (Exp 13, p.50-51):
 * Mean slit width e = 0.01501 cm, verified sodium wavelength = 5891 A.
 */
export function generateHandbookSingleSlitSample(): readonly SingleSlitTrial[] {
  const referenceMicrometerCm = 0.015005;
  return [1, 2, 3].map((orderN) => {
    const thetaDeg = computeSingleSlitMinimumDeg(0.1501, SODIUM_WAVELENGTH_A, orderN);
    const center = 180.0;
    const leftDeg = Number((center + thetaDeg).toFixed(4));
    const rightDeg = Number((center - thetaDeg).toFixed(4));
    const slitWidthCm = computeSlitWidthCm(orderN, SODIUM_WAVELENGTH_A, thetaDeg);
    const verifiedWavelengthA = computeVerifiedWavelengthA(referenceMicrometerCm, orderN, thetaDeg);
    return {
      orderN,
      leftDeg,
      rightDeg,
      thetaDeg,
      slitWidthCm,
      verifiedWavelengthA
    };
  });
}
