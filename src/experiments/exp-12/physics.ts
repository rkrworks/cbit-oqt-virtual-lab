import { linearRegression } from '../../core/physics/regression.js';

export const ELEMENTARY_CHARGE_C = 1.602176634e-19;
export const PLANCK_CODATA_JS = 6.62607015e-34;
export const SPEED_OF_LIGHT_MS = 2.99792458e8;

export interface LedSpec {
  readonly index: 1 | 2 | 3;
  readonly colorName: 'Red' | 'Green' | 'Blue';
  readonly material: string;
  readonly thresholdV: number;
  readonly handbookWavelengthA: number;
  readonly hex: string;
}

const DEFAULT_LED: LedSpec = {
  index: 1,
  colorName: 'Red',
  material: 'GaAsP',
  thresholdV: 1.8,
  handbookWavelengthA: 6893,
  hex: '#ef4444'
};

export const EXP12_LEDS: readonly LedSpec[] = [
  DEFAULT_LED,
  {
    index: 2,
    colorName: 'Green',
    material: 'GaP',
    thresholdV: 2.1,
    handbookWavelengthA: 5908,
    hex: '#22c55e'
  },
  {
    index: 3,
    colorName: 'Blue',
    material: 'InGaN',
    thresholdV: 2.68,
    handbookWavelengthA: 4629,
    hex: '#3b82f6'
  }
];

export interface LedParams {
  readonly ledColourIndex: number;
  readonly supplyVoltageV: number;
  readonly seriesResistanceOhm: number;
}

export const EXP12_DEFAULTS: LedParams = {
  ledColourIndex: 1,
  supplyVoltageV: 2.4,
  seriesResistanceOhm: 100
};

export interface LedTrial {
  readonly colorName: string;
  readonly supplyVoltageV: number;
  readonly forwardVoltageV: number;
  readonly forwardCurrentMa: number;
  readonly seriesResistanceOhm: number;
}

export function getLedSpec(ledColourIndex: number): LedSpec {
  const idx = Math.round(ledColourIndex);
  return EXP12_LEDS.find((l) => l.index === idx) ?? DEFAULT_LED;
}

/**
 * Solves the LED + series current-limiting resistor circuit V_supply = V_F + I_F * R.
 * Uses a smooth knee transition around thresholdV and dynamic junction slope resistance (~15 Ohm).
 */
export function solveLedOperatingPoint(
  supplyVoltageV: number,
  thresholdV: number,
  seriesResistanceOhm: number
): {
  readonly forwardVoltageV: number;
  readonly forwardCurrentMa: number;
  readonly emissionFraction: number;
} {
  if (supplyVoltageV <= 0 || !(seriesResistanceOhm > 0)) {
    return { forwardVoltageV: 0, forwardCurrentMa: 0, emissionFraction: 0 };
  }
  const rDyn = 15;
  const diff = supplyVoltageV - thresholdV;
  const excessV = 0.5 * (diff + Math.sqrt(diff * diff + 0.012));
  const forwardCurrentMa = Math.min(35, (excessV * 1000) / (seriesResistanceOhm + rDyn));
  const forwardVoltageV = Math.max(
    0,
    supplyVoltageV - (forwardCurrentMa / 1000) * seriesResistanceOhm
  );
  const emissionFraction = Math.min(1, forwardCurrentMa / 20);
  return { forwardVoltageV, forwardCurrentMa, emissionFraction };
}

/**
 * Wavelength lambda (A) = hc / (e * V_Threshold) * 10^10
 * plus handbook quick formula 12400 / V_Threshold.
 */
export function computeWavelengthFromThresholdA(thresholdV: number): number {
  if (!(thresholdV > 0)) return Number.NaN;
  return ((PLANCK_CODATA_JS * SPEED_OF_LIGHT_MS) / (ELEMENTARY_CHARGE_C * thresholdV)) * 1e10;
}

export function computeBandgapEv(thresholdV: number): number {
  return Math.max(0, thresholdV);
}

/**
 * Estimates knee threshold voltage V_Threshold by extrapolating the steep conducting
 * portion of the I-V trials (I_F >= 1.5 mA) to I = 0.
 */
export function analyzeLedTrials(
  trials: readonly LedTrial[],
  fallbackThresholdV: number
): {
  readonly estimatedThresholdV: number;
  readonly wavelengthA: number;
  readonly bandgapEv: number;
  readonly peakCurrentMa: number;
} {
  if (trials.length === 0) {
    return {
      estimatedThresholdV: Number.NaN,
      wavelengthA: Number.NaN,
      bandgapEv: Number.NaN,
      peakCurrentMa: Number.NaN
    };
  }
  const peakCurrentMa = Math.max(...trials.map((t) => t.forwardCurrentMa));
  const steep = trials.filter((t) => t.forwardCurrentMa >= 1.5);
  let estimatedThresholdV = fallbackThresholdV;
  if (steep.length >= 2) {
    const reg = linearRegression(
      steep.map((t) => t.forwardVoltageV),
      steep.map((t) => t.forwardCurrentMa)
    );
    if (reg.slope > 1) {
      const xIntercept = -reg.intercept / reg.slope;
      if (Number.isFinite(xIntercept) && xIntercept > 0.5 && xIntercept < 4.5) {
        estimatedThresholdV = xIntercept;
      }
    }
  }
  return {
    estimatedThresholdV,
    wavelengthA: computeWavelengthFromThresholdA(estimatedThresholdV),
    bandgapEv: computeBandgapEv(estimatedThresholdV),
    peakCurrentMa
  };
}

export function generateHandbookLedSample(ledColourIndex = 1): readonly LedTrial[] {
  const spec = getLedSpec(ledColourIndex);
  const vsSteps = [0.8, 1.4, 1.75, 1.9, 2.1, 2.3, 2.6, 2.9, 3.3, 3.7];
  return vsSteps.map((vs) => {
    const pt = solveLedOperatingPoint(vs, spec.thresholdV, 100);
    return {
      colorName: spec.colorName,
      supplyVoltageV: vs,
      forwardVoltageV: Number(pt.forwardVoltageV.toFixed(3)),
      forwardCurrentMa: Number(pt.forwardCurrentMa.toFixed(2)),
      seriesResistanceOhm: 100
    };
  });
}
