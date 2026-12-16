/**
 * Experiment 05: Diffraction Grating – Normal Incidence (Pure Physics)
 * Zero DOM or Three.js dependencies.
 */

export interface GratingParams {
  readonly linesPerInch: number;
  readonly orderN: number;
  readonly wavelengthNm: number;
}

export const EXP05_DEFAULTS: GratingParams = {
  linesPerInch: 15000,
  orderN: 1,
  wavelengthNm: 576.96
};

export interface HgSpectralLine {
  readonly name: string;
  readonly symbol: string;
  readonly wavelengthA: number;
  readonly hexColor: string;
}

export const MERCURY_LINES: readonly HgSpectralLine[] = [
  { name: 'Violet', symbol: 'v', wavelengthA: 4046.6, hexColor: '#9b6bff' },
  { name: 'Blue', symbol: 'b', wavelengthA: 4358.3, hexColor: '#4e8dff' },
  { name: 'Green', symbol: 'g', wavelengthA: 5460.7, hexColor: '#4ade80' },
  { name: 'Yellow-1', symbol: 'y₁', wavelengthA: 5769.6, hexColor: '#fde047' },
  { name: 'Yellow-2', symbol: 'y₂', wavelengthA: 5791.7, hexColor: '#facc15' }
];

export function lpiToLinesPerCmExp05(lpi: number): number {
  if (!Number.isFinite(lpi) || lpi <= 0) return Number.NaN;
  return lpi / 2.54;
}

export function computeDiffractionAngleDeg(
  wavelengthA: number,
  linesPerCm: number,
  orderN: number
): number {
  if (
    !Number.isFinite(wavelengthA) ||
    !Number.isFinite(linesPerCm) ||
    !Number.isFinite(orderN) ||
    wavelengthA <= 0 ||
    linesPerCm <= 0 ||
    orderN <= 0
  ) {
    return Number.NaN;
  }
  const sinTheta = orderN * linesPerCm * (wavelengthA * 1e-8);
  if (sinTheta > 1) return Number.NaN;
  return (Math.asin(sinTheta) * 180) / Math.PI;
}

export function computeNormalIncidenceWavelengthA(
  twoThetaDeg: number,
  linesPerCm: number,
  orderN: number
): number {
  if (
    !Number.isFinite(twoThetaDeg) ||
    !Number.isFinite(linesPerCm) ||
    !Number.isFinite(orderN) ||
    twoThetaDeg <= 0 ||
    twoThetaDeg >= 180 ||
    linesPerCm <= 0 ||
    orderN <= 0
  ) {
    return Number.NaN;
  }
  const thetaRad = ((twoThetaDeg / 2) * Math.PI) / 180;
  return (Math.sin(thetaRad) / (linesPerCm * orderN)) * 1e8;
}

export function formatDegMin(deg: number): string {
  if (!Number.isFinite(deg)) return 'Beyond 90°';
  const sign = deg < 0 ? '−' : '';
  const abs = Math.abs(deg);
  let d = Math.floor(abs);
  let m = Math.round((abs - d) * 60);
  if (m === 60) {
    d += 1;
    m = 0;
  }
  return `${sign}${d}° ${String(m).padStart(2, '0')}'`;
}

export interface GratingTrial {
  readonly lineName: string;
  readonly orderN: number;
  readonly twoThetaDeg: number;
  readonly thetaDeg: number;
  readonly wavelengthA: number;
}

export function generateHandbookHgDoubletSample(lpi = 15000): readonly GratingTrial[] {
  const N = lpiToLinesPerCmExp05(lpi);
  return MERCURY_LINES.map((line) => {
    const thetaDeg = computeDiffractionAngleDeg(line.wavelengthA, N, 1);
    const twoThetaDeg = Number((2 * thetaDeg).toFixed(3));
    const wavelengthA = computeNormalIncidenceWavelengthA(twoThetaDeg, N, 1);
    return {
      lineName: `${line.name} (${line.symbol})`,
      orderN: 1,
      twoThetaDeg,
      thetaDeg: twoThetaDeg / 2,
      wavelengthA
    };
  }).filter((t) => Number.isFinite(t.wavelengthA));
}
