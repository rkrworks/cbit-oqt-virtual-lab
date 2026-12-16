/**
 * Badge & Reading display components.
 * Contract A: Every Reading rendered on screen MUST pass through ReadingBadge / ProvenanceBadge.
 */
import { formatNumericValue, getProvenanceLabel } from '../../core/readings/provenance.js';
import type { Reading, ReadingSource } from '../../core/readings/reading.js';

const SOURCE_SYMBOLS: Readonly<Record<ReadingSource, string>> = {
  simulated: '◈',
  sample: '◇',
  real: '●'
};

export function ProvenanceBadge(source: ReadingSource): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = `badge badge--${source}`;
  span.dataset.provenance = source;
  span.textContent = `${SOURCE_SYMBOLS[source]} ${getProvenanceLabel(source)}`;
  return span;
}

export function StatusBadge(
  text: string,
  variant: 'neutral' | 'success' | 'warning' = 'neutral'
): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = `badge badge--${variant}`;
  span.textContent = text;
  return span;
}

export function ReadingDisplay(reading: Reading, sigFigs = 4): HTMLDivElement {
  const wrap = document.createElement('div');
  wrap.className = 'reading-display';

  const labelEl = document.createElement('span');
  labelEl.className = 'reading-display__label';
  labelEl.textContent = `${reading.label}:`;

  const valueEl = document.createElement('strong');
  valueEl.className = 'reading-display__value';
  const valStr = formatNumericValue(reading.value, sigFigs);
  const uncStr =
    reading.uncertainty !== undefined && Number.isFinite(reading.uncertainty)
      ? ` ± ${formatNumericValue(reading.uncertainty, 2)}`
      : '';
  valueEl.textContent = `${valStr}${uncStr}${reading.unit ? ` ${reading.unit}` : ''}`;

  wrap.append(labelEl, valueEl, ProvenanceBadge(reading.source));
  return wrap;
}
