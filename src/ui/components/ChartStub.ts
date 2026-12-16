/**
 * Placeholder ChartStub component for the foundation release.
 * Accepts typed data points, renders a clean SVG preview, and ALWAYS provides
 * an accessible text table alternative.
 */
import type { ReadingSource } from '../../core/readings/reading.js';
import { ProvenanceBadge } from './Badge.js';
import { Table } from './Table.js';

export interface ChartPoint {
  readonly xLabel: string;
  readonly yValue: number;
}

export interface ChartStubOptions {
  readonly title: string;
  readonly xAxisLabel: string;
  readonly yAxisLabel: string;
  readonly source: ReadingSource;
  readonly points: readonly ChartPoint[];
}

export function ChartStub(opts: ChartStubOptions): HTMLElement {
  const wrap = document.createElement('section');
  wrap.className = 'chart-stub';

  const header = document.createElement('div');
  header.className = 'chart-stub__header';
  const heading = document.createElement('h3');
  heading.textContent = opts.title;
  header.append(heading, ProvenanceBadge(opts.source));
  wrap.append(header);

  const note = document.createElement('p');
  note.className = 'muted-text';
  note.textContent =
    'Foundation chart placeholder (full interactive graphing module will plug in here). Accessible data table provided below.';
  wrap.append(note);

  if (opts.points.length > 0) {
    const maxY = Math.max(1, ...opts.points.map((p) => p.yValue));
    const width = 420;
    const height = 150;
    const padX = 36;
    const padY = 20;
    const barW = Math.max(12, Math.floor((width - padX * 2) / opts.points.length) - 6);

    const bars = opts.points
      .map((p, idx) => {
        const x = padX + idx * ((width - padX * 2) / opts.points.length) + 3;
        const barH = (p.yValue / maxY) * (height - padY * 2);
        const y = height - padY - barH;
        return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW}" height="${barH.toFixed(1)}" fill="var(--accent)" rx="2" />`;
      })
      .join('');

    const svgWrap = document.createElement('div');
    svgWrap.className = 'chart-stub__svg';
    svgWrap.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="150" role="img"
        aria-label="${opts.title}: ${opts.yAxisLabel} versus ${opts.xAxisLabel}">
        <line x1="${padX}" y1="${height - padY}" x2="${width - 10}" y2="${height - padY}" stroke="var(--border-strong)" stroke-width="1.5" />
        <line x1="${padX}" y1="10" x2="${padX}" y2="${height - padY}" stroke="var(--border-strong)" stroke-width="1.5" />
        ${bars}
      </svg>
    `;
    wrap.append(svgWrap);
  }

  // Mandatory text table alternative
  const tableEl = Table({
    caption: `${opts.title} (${opts.xAxisLabel} vs ${opts.yAxisLabel})`,
    columns: [opts.xAxisLabel, opts.yAxisLabel],
    rows:
      opts.points.length > 0
        ? opts.points.map((p) => [p.xLabel, String(p.yValue)])
        : [['No data yet', '0']]
  });
  wrap.append(tableEl);
  return wrap;
}
