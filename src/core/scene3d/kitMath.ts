/**
 * Pure mathematical helpers for the shared 3D apparatus kit.
 * Zero DOM or Three.js dependencies so every helper is deterministic and unit-testable.
 */

export interface ArcTickTransform {
  readonly x: number;
  readonly y: number;
  readonly rotationZ: number;
}

/**
 * Clamp and optionally quantize a parameter value to a step grid within [min, max].
 */
export function clampKnobValue(value: number, min: number, max: number, step?: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(min) || !Number.isFinite(max)) {
    return Number.isFinite(min) ? min : 0;
  }
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  const clamped = Math.min(hi, Math.max(lo, value));
  if (step !== undefined && Number.isFinite(step) && step > 0) {
    const snapped = lo + Math.round((clamped - lo) / step) * step;
    const clampedSnapped = Math.min(hi, Math.max(lo, snapped));
    return Number(clampedSnapped.toFixed(10));
  }
  return clamped;
}

/**
 * Normalize a value inside [min, max] to [0, 1].
 */
export function valueToNormalized(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(min) || !Number.isFinite(max) || max === min) {
    return 0;
  }
  const t = (value - min) / (max - min);
  return Math.min(1, Math.max(0, t));
}

/**
 * Map a physical reading to an analog meter needle rotation around Z (radians).
 * Default sweep goes from +2.094 rad (+120 deg, left) at min to -2.094 rad (-120 deg, right) at max.
 */
export function valueToNeedleAngle(
  value: number,
  min: number,
  max: number,
  minAngleRad = (2 * Math.PI) / 3,
  maxAngleRad = -(2 * Math.PI) / 3
): number {
  const t = valueToNormalized(value, min, max);
  return minAngleRad + t * (maxAngleRad - minAngleRad);
}

/**
 * Map a rotary knob parameter value to a rotation angle (radians).
 */
export function knobValueToAngle(
  value: number,
  min: number,
  max: number,
  startAngleRad = (3 * Math.PI) / 4,
  sweepRad = -(3 * Math.PI) / 2
): number {
  const t = valueToNormalized(value, min, max);
  return startAngleRad + t * sweepRad;
}

/**
 * Compute evenly spaced 1D tick coordinates for linear rulers, optical benches, and Vernier sleeves.
 */
export function computeTickPositions(count: number, length: number, centered = true): number[] {
  if (!Number.isFinite(count) || !Number.isFinite(length) || count < 1 || length <= 0) {
    return [];
  }
  const n = Math.floor(count);
  if (n === 1) return [centered ? 0 : length / 2];
  const offset = centered ? -length / 2 : 0;
  const positions: number[] = [];
  for (let i = 0; i < n; i++) {
    positions.push(offset + (i / (n - 1)) * length);
  }
  return positions;
}

/**
 * Compute radial tick coordinates around a dial face in the XY plane.
 */
export function computeArcTickTransforms(
  count: number,
  radius: number,
  startAngleRad = (5 * Math.PI) / 6,
  endAngleRad = Math.PI / 6
): ArcTickTransform[] {
  if (!Number.isFinite(count) || !Number.isFinite(radius) || count < 2 || radius <= 0) {
    return [];
  }
  const n = Math.floor(count);
  const out: ArcTickTransform[] = [];
  for (let i = 0; i < n; i++) {
    const frac = i / (n - 1);
    const angle = startAngleRad + frac * (endAngleRad - startAngleRad);
    out.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      rotationZ: angle - Math.PI / 2
    });
  }
  return out;
}

/**
 * Compute micrometer thimble rotation angle (radians) from linear displacement and screw pitch.
 */
export function angleFromScrewPitch(displacementMm: number, pitchMm = 0.5): number {
  if (!Number.isFinite(displacementMm) || !Number.isFinite(pitchMm) || pitchMm <= 0) {
    return 0;
  }
  return (displacementMm / pitchMm) * Math.PI * 2;
}
