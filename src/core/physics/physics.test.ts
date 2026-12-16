import { describe, expect, it } from 'vitest';
import {
  angstromToMeters,
  angstromToNm,
  celsiusToKelvin,
  cmToMeters,
  combineQuadrature,
  degToRad,
  dynesPerCm2ToPa,
  gramsToKg,
  linearRegression,
  lpiToLinesPerCm,
  metersToCm,
  mmToCm,
  propagatePowerLaw,
  standardErrorOfMean
} from './index.js';

describe('core/physics/units', () => {
  it('converts standard physics units accurately', () => {
    expect(cmToMeters(80)).toBeCloseTo(0.8, 9);
    expect(metersToCm(1.5)).toBeCloseTo(150, 9);
    expect(mmToCm(12.5)).toBeCloseTo(1.25, 9);
    expect(gramsToKg(1000)).toBe(1);
    expect(dynesPerCm2ToPa(2.1e11)).toBeCloseTo(2.1e10, 2);
    expect(angstromToMeters(5893)).toBeCloseTo(5.893e-7, 12);
    expect(angstromToNm(6536)).toBeCloseTo(653.6, 5);
    expect(celsiusToKelvin(27)).toBeCloseTo(300.15, 5);
    expect(lpiToLinesPerCm(15000)).toBeCloseTo(5905.5118, 3);
    expect(degToRad(180)).toBeCloseTo(Math.PI, 9);
  });

  it('returns NaN for NaN/Infinity/invalid negative inputs', () => {
    expect(Number.isNaN(cmToMeters(Number.NaN))).toBe(true);
    expect(Number.isNaN(metersToCm(Number.POSITIVE_INFINITY))).toBe(true);
    expect(Number.isNaN(mmToCm(Number.NaN))).toBe(true);
    expect(Number.isNaN(gramsToKg(Number.NaN))).toBe(true);
    expect(Number.isNaN(dynesPerCm2ToPa(Number.NaN))).toBe(true);
    expect(Number.isNaN(angstromToMeters(Number.NaN))).toBe(true);
    expect(Number.isNaN(angstromToNm(Number.NaN))).toBe(true);
    expect(Number.isNaN(celsiusToKelvin(Number.NaN))).toBe(true);
    expect(Number.isNaN(lpiToLinesPerCm(-10))).toBe(true);
    expect(Number.isNaN(degToRad(Number.NaN))).toBe(true);
  });
});

describe('core/physics/uncertainty', () => {
  it('propagates power-law error (including a^4 amplification)', () => {
    const res = propagatePowerLaw(100, [{ value: 10, uncertainty: 0.5, power: -4 }]);
    expect(res.pctError).toBeCloseTo(20, 6);
    expect(res.absError).toBeCloseTo(20, 6);
  });

  it('handles zero, negative uncertainty, division by zero, and NaN safely', () => {
    expect(propagatePowerLaw(50, [{ value: 10, uncertainty: 0, power: 2 }]).absError).toBe(0);
    expect(Number.isNaN(propagatePowerLaw(Number.NaN, []).absError)).toBe(true);
    expect(
      Number.isNaN(propagatePowerLaw(10, [{ value: 0, uncertainty: 0.1, power: 1 }]).absError)
    ).toBe(true);
    expect(
      Number.isNaN(propagatePowerLaw(10, [{ value: 5, uncertainty: -0.1, power: 1 }]).absError)
    ).toBe(true);
    expect(
      Number.isNaN(
        propagatePowerLaw(10, [{ value: Number.NaN, uncertainty: 0.1, power: 1 }]).absError
      )
    ).toBe(true);
  });

  it('combines uncertainties in quadrature and computes standard error of mean', () => {
    expect(combineQuadrature([3, 4])).toBeCloseTo(5, 9);
    expect(Number.isNaN(combineQuadrature([3, -1]))).toBe(true);
    expect(standardErrorOfMean([2, 4, 6, 8])).toBeCloseTo(Math.sqrt(20 / 3 / 4), 6);
    expect(Number.isNaN(standardErrorOfMean([1]))).toBe(true);
    expect(Number.isNaN(standardErrorOfMean([1, Number.NaN]))).toBe(true);
  });
});

describe('core/physics/regression', () => {
  it('computes exact slope, intercept, R^2, and slopeSE', () => {
    const reg = linearRegression([1, 2, 3, 4], [3, 5, 7, 9]);
    expect(reg.slope).toBeCloseTo(2, 9);
    expect(reg.intercept).toBeCloseTo(1, 9);
    expect(reg.r2).toBeCloseTo(1, 9);
    expect(reg.slopeSE).toBeCloseTo(0, 9);
  });

  it('handles edge cases: constant X, constant Y, <2 points, mismatched arrays, NaN', () => {
    expect(Number.isNaN(linearRegression([2, 2, 2], [1, 2, 3]).slope)).toBe(true);
    expect(linearRegression([1, 2, 3], [5, 5, 5]).r2).toBe(1);
    expect(Number.isNaN(linearRegression([1], [2]).slope)).toBe(true);
    expect(Number.isNaN(linearRegression([1, 2], [3]).slope)).toBe(true);
    expect(Number.isNaN(linearRegression([1, Number.NaN], [2, 3]).slope)).toBe(true);
  });
});
