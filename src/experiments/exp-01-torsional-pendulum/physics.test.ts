/**
 * Unit tests for Experiment 01: Torsional Pendulum (CBIT 26PYC02 Handbook, Section 8).
 *
 * HAND RECOMPUTATION OF HANDBOOK WORKED EXAMPLE (Pages 8–10):
 * -----------------------------------------------------------
 * Given:
 *   Disc mass M            = 1000.0 g
 *   Disc radius R          = 7.50 cm
 *   Wire length l          = 80.0 cm
 *   Wire radius a          = 0.0460 cm  (screw gauge: mean d = 0.0920 cm after ZC = +0.002 cm)
 *   50 trials mean period  = 122.500 / 50 = 2.4500 s
 *   Peak Class IV (-0.010 to +0.010 s): n = 14 trials, sum of errors = +0.014 s
 *   Peak class average     = +0.014 / 14 = +0.0010 s
 *   Gaussian period T      = 2.4500 + 0.0010 = 2.451 s
 *
 * Step 1: Moment of Inertia
 *   I = (M * R^2) / 2 = (1000.0 * 7.50^2) / 2 = (1000.0 * 56.25) / 2 = 28125.0 g·cm^2
 *
 * Step 2: Fourth power of wire radius
 *   a^4 = (0.0460)^4 = 0.002116^2 = 4.477456 × 10^-6 cm^4
 *
 * Step 3: Square of period
 *   T^2 = (2.451)^2 = 6.007401 s^2
 *
 * Step 4: Rigidity modulus (exact evaluation of handbook formula η = 8πIl / (a^4 T^2))
 *   Numerator   = 8 * 3.141592653589793 * 28125.0 * 80.0 = 56,548,667.76461628
 *   Denominator = 4.477456e-6 * 6.007401 = 2.6897873440056e-5
 *   Quotient η  = 56,548,667.76461628 / 2.6897873440056e-5 = 2.102347 × 10^12 Dynes/cm^2
 *               = 2.102347 × 10^11 N/m^2
 *   (Note: The handbook page 10 prints the exact numerator 5.654867e7 and denominator
 *   2.689787e-5, then slips one power of ten to 2.102 × 10^11 Dynes/cm^2; this test verifies
 *   the mathematically exact quotient 2.1023 × 10^12 Dynes/cm^2.)
 *
 * Step 5: Torsional constant C and T = 2π√(I/C) round-trip
 *   C = π * η * a^4 / (2 * l) = π * 2.102347e12 * 4.477456e-6 / 160 = 184,824.9 Dyne·cm/rad
 *   T = 2π * sqrt(28125 / 184824.9) = 2π * 0.39009 = 2.4510 s
 */
import { describe, expect, it } from 'vitest';
import { loadExperiments } from '../../core/data/loadExperiments.js';
import {
  EXP01_DEFAULTS,
  analyzeTorsionalPeriods,
  computeModelPeriod,
  computeMomentOfInertia,
  computePeriodFromIC,
  computePeriodFromTimedOscillations,
  computeRigidityModulusCGS,
  computeTorsionalConstant
} from './physics.js';

describe('Exp 01 Torsional Pendulum — Handbook Worked Example & Edge Cases', () => {
  it('matches the hand-recomputed CBIT handbook worked example across all 50 sample trials', () => {
    const catalog = loadExperiments();
    const exp01 = catalog.experiments[0];
    expect(exp01?.id).toBe('exp-01');
    const periods = exp01?.samplePeriods ?? [];
    expect(periods.length).toBe(50);

    const I = computeMomentOfInertia(1000.0, 7.5);
    expect(I).toBe(28125.0);

    const etaDirect = computeRigidityModulusCGS(I, 80.0, 0.046, 2.451);
    expect(etaDirect).toBeCloseTo(2.102347e12, -8);

    const C = computeTorsionalConstant(etaDirect, 0.046, 80.0);
    const TroundTrip = computePeriodFromIC(I, C);
    expect(TroundTrip).toBeCloseTo(2.451, 3);

    const analysis = analyzeTorsionalPeriods(periods, EXP01_DEFAULTS);
    expect(analysis.count).toBe(50);
    expect(analysis.meanPeriodSec).toBeCloseTo(2.45, 3);
    expect(analysis.estimatedPeriodSec).toBeCloseTo(2.451, 2);
    expect(analysis.momentOfInertiaCGS).toBe(28125.0);
    expect(analysis.rigidityModulusCGS).toBeGreaterThan(2.05e12);
    expect(analysis.rigidityModulusCGS).toBeLessThan(2.15e12);
    expect(analysis.rigidityModulusSI).toBeCloseTo(analysis.rigidityModulusCGS * 0.1, 2);
    expect(analysis.uncertaintyCGS.pctError).toBeGreaterThan(0);
    expect(analysis.uncertaintyCGS.pctError).toBeLessThan(10);
    expect(analysis.bins).toHaveLength(7);
  });

  it('computes model period T = 2*pi*sqrt(I/C) and responds monotonically to length l', () => {
    const t60 = computeModelPeriod({ ...EXP01_DEFAULTS, lengthCm: 60 });
    const t80 = computeModelPeriod({ ...EXP01_DEFAULTS, lengthCm: 80 });
    const t100 = computeModelPeriod({ ...EXP01_DEFAULTS, lengthCm: 100 });
    expect(t80).toBeCloseTo(2.451, 2);
    expect(t60).toBeLessThan(t80);
    expect(t80).toBeLessThan(t100);
  });

  it('computes period from timed oscillations and handles zero, negative, and NaN inputs safely', () => {
    expect(computePeriodFromTimedOscillations(12.25, 5)).toBeCloseTo(2.45, 5);
    expect(Number.isNaN(computePeriodFromTimedOscillations(0, 5))).toBe(true);
    expect(Number.isNaN(computePeriodFromTimedOscillations(12.25, 0))).toBe(true);
    expect(Number.isNaN(computePeriodFromTimedOscillations(-5, 5))).toBe(true);
    expect(Number.isNaN(computePeriodFromTimedOscillations(Number.NaN, 5))).toBe(true);

    expect(Number.isNaN(computeMomentOfInertia(0, 7.5))).toBe(true);
    expect(Number.isNaN(computeMomentOfInertia(-100, 7.5))).toBe(true);
    expect(Number.isNaN(computeMomentOfInertia(1000, Number.NaN))).toBe(true);

    expect(Number.isNaN(computeTorsionalConstant(0, 0.046, 80))).toBe(true);
    expect(Number.isNaN(computeTorsionalConstant(2e12, 0.046, 0))).toBe(true);
    expect(Number.isNaN(computePeriodFromIC(28125, 0))).toBe(true);
    expect(Number.isNaN(computePeriodFromIC(-1, 100))).toBe(true);
    expect(Number.isNaN(computeRigidityModulusCGS(28125, 80, 0, 2.45))).toBe(true);
    expect(Number.isNaN(computeRigidityModulusCGS(28125, 80, 0.046, 0))).toBe(true);
  });

  it('returns empty analysis for empty or invalid period arrays and handles <5 trials', () => {
    const empty = analyzeTorsionalPeriods([], EXP01_DEFAULTS);
    expect(empty.count).toBe(0);
    expect(Number.isNaN(empty.rigidityModulusCGS)).toBe(true);

    const small = analyzeTorsionalPeriods([2.44, 2.46, Number.NaN, -1], EXP01_DEFAULTS);
    expect(small.count).toBe(2);
    expect(small.estimatedPeriodSec).toBeCloseTo(2.45, 5);
  });
});
