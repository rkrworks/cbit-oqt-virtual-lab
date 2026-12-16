/**
 * Contract A: Reading type.
 * Every number the app displays or exports MUST be represented as a Reading.
 * A Reading without an explicit `source` is a compile-time TypeScript error.
 */

export type ReadingSource = 'real' | 'simulated' | 'sample';

export interface Reading {
  readonly value: number;
  readonly unit: string;
  readonly uncertainty?: number;
  readonly source: ReadingSource;
  readonly label: string;
  readonly recordedAt: string;
}

export function createReading(input: {
  value: number;
  unit: string;
  uncertainty?: number;
  source: ReadingSource;
  label: string;
  recordedAt?: string;
}): Reading {
  const base: Reading = {
    value: input.value,
    unit: input.unit,
    source: input.source,
    label: input.label,
    recordedAt: input.recordedAt ?? new Date().toISOString()
  };
  if (input.uncertainty !== undefined) {
    return { ...base, uncertainty: input.uncertainty };
  }
  return base;
}
