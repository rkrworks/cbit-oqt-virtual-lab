import { describe, expect, it } from 'vitest';
import {
  formatNumericValue,
  formatReadingPlainText,
  getProvenanceLabel,
  serializeReadingsToCSV
} from './provenance.js';
import { createReading } from './reading.js';

describe('core/readings provenance contract', () => {
  it('maps all three ReadingSource values to exact mandatory labels', () => {
    expect(getProvenanceLabel('simulated')).toBe('SIMULATED');
    expect(getProvenanceLabel('sample')).toBe('ILLUSTRATIVE SAMPLE DATA');
    expect(getProvenanceLabel('real')).toBe('REAL MEASUREMENT');
  });

  it('formats readings with uncertainty, units, and provenance tag', () => {
    const r = createReading({
      value: 2.451,
      unit: 's',
      uncertainty: 0.005,
      source: 'sample',
      label: 'Period T',
      recordedAt: '2026-12-16T00:00:00.000Z'
    });
    const text = formatReadingPlainText(r, 4);
    expect(text).toContain('Period T: 2.451 ± 0.005 s');
    expect(text).toContain('[ILLUSTRATIVE SAMPLE DATA]');

    const csv = serializeReadingsToCSV([r]);
    expect(csv).toContain('ILLUSTRATIVE SAMPLE DATA');
    expect(csv).toContain('2.451');
  });

  it('formats scientific and non-finite numbers cleanly', () => {
    expect(formatNumericValue(Number.NaN)).toBe('—');
    expect(formatNumericValue(0)).toBe('0');
    expect(formatNumericValue(2.102e11, 4)).toBe('2.102e+11');
  });
});
