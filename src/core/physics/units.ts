/**
 * Pure unit conversion utilities for CBIT OQT Virtual Lab (CGS <-> SI, optical, angular).
 * Zero DOM or Three.js dependencies.
 */

export function cmToMeters(cm: number): number {
  if (!Number.isFinite(cm)) return Number.NaN;
  return cm / 100;
}

export function metersToCm(m: number): number {
  if (!Number.isFinite(m)) return Number.NaN;
  return m * 100;
}

export function mmToCm(mm: number): number {
  if (!Number.isFinite(mm)) return Number.NaN;
  return mm / 10;
}

export function gramsToKg(g: number): number {
  if (!Number.isFinite(g)) return Number.NaN;
  return g / 1000;
}

/** 1 Dyne/cm^2 = 0.1 N/m^2 (Pa) */
export function dynesPerCm2ToPa(dynesPerCm2: number): number {
  if (!Number.isFinite(dynesPerCm2)) return Number.NaN;
  return dynesPerCm2 * 0.1;
}

export function angstromToMeters(angstrom: number): number {
  if (!Number.isFinite(angstrom)) return Number.NaN;
  return angstrom * 1e-10;
}

export function angstromToNm(angstrom: number): number {
  if (!Number.isFinite(angstrom)) return Number.NaN;
  return angstrom / 10;
}

export function celsiusToKelvin(celsius: number): number {
  if (!Number.isFinite(celsius)) return Number.NaN;
  return celsius + 273.15;
}

export function lpiToLinesPerCm(lpi: number): number {
  if (!Number.isFinite(lpi) || lpi < 0) return Number.NaN;
  return lpi / 2.54;
}

export function degToRad(deg: number): number {
  if (!Number.isFinite(deg)) return Number.NaN;
  return (deg * Math.PI) / 180;
}
