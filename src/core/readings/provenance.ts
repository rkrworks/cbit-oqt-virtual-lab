/**
 * Provenance labelling helpers shared by UI Badge rendering and CSV/JSON/text exports.
 */
import type { Reading, ReadingSource } from './reading.js';

export const PROVENANCE_LABELS: Readonly<Record<ReadingSource, string>> = {
  simulated: 'SIMULATED',
  sample: 'ILLUSTRATIVE SAMPLE DATA',
  real: 'REAL MEASUREMENT'
};

export function getProvenanceLabel(source: ReadingSource): string {
  return PROVENANCE_LABELS[source];
}

export function formatNumericValue(value: number, sigFigs = 4): string {
  if (!Number.isFinite(value)) return '—';
  if (value === 0) return '0';
  const abs = Math.abs(value);
  if (abs >= 1e-3 && abs < 1e4) {
    return Number(value.toPrecision(sigFigs)).toString();
  }
  return value.toExponential(Math.max(1, sigFigs - 1));
}

export function formatReadingPlainText(reading: Reading, sigFigs = 4): string {
  const valStr = formatNumericValue(reading.value, sigFigs);
  const uncStr =
    reading.uncertainty !== undefined && Number.isFinite(reading.uncertainty)
      ? ` ± ${formatNumericValue(reading.uncertainty, 2)}`
      : '';
  const unitStr = reading.unit ? ` ${reading.unit}` : '';
  const tag = getProvenanceLabel(reading.source);
  return `${reading.label}: ${valStr}${uncStr}${unitStr} [${tag}]`;
}

export function serializeReadingsToCSV(readings: readonly Reading[]): string {
  const header = 'Label,Value,Uncertainty,Unit,Provenance,RecordedAt';
  const rows = readings.map((r) => {
    const safeLabel = `"${r.label.replaceAll('"', '""')}"`;
    const safeUnit = `"${r.unit.replaceAll('"', '""')}"`;
    const unc = r.uncertainty !== undefined ? String(r.uncertainty) : '';
    const prov = `"${getProvenanceLabel(r.source)}"`;
    return `${safeLabel},${r.value},${unc},${safeUnit},${prov},${r.recordedAt}`;
  });
  return [header, ...rows].join('\n');
}
