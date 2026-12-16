/**
 * Interactive SVG Chart & Accessible Data Table component.
 * Supports bar histograms, line/scatter curves, OLS linear regression overlay
 * via core/physics/regression, and PNG download with provenance watermark.
 */
import { linearRegression } from '../../core/physics/regression.js';
import { getProvenanceLabel } from '../../core/readings/provenance.js';
import type { ReadingSource } from '../../core/readings/reading.js';
import { ProvenanceBadge } from './Badge.js';
import { Button } from './Button.js';
import { Table } from './Table.js';

export interface ChartPoint {
  readonly xLabel: string;
  readonly yValue: number;
  readonly xNumeric?: number;
}

export interface ChartStubOptions {
  readonly title: string;
  readonly xAxisLabel: string;
  readonly yAxisLabel: string;
  readonly source: ReadingSource;
  readonly points: readonly ChartPoint[];
  readonly mode?: 'bar' | 'line' | 'scatter';
  readonly showRegression?: boolean;
  readonly slopeUnit?: string;
  readonly exportFilename?: string;
}

function escapeXml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function formatCoef(n: number): string {
  if (!Number.isFinite(n)) return '—';
  const abs = Math.abs(n);
  if (abs === 0) return '0';
  if (abs >= 1e-3 && abs < 1e4) return Number(n.toPrecision(4)).toString();
  return n.toExponential(3);
}

function exportChartPng(opts: ChartStubOptions, svgEl: SVGSVGElement, filename: string): void {
  const w = 880;
  const h = 420;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Resolve CSS colors cleanly for standalone PNG output
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(w));
  clone.setAttribute('height', String(h - 96));
  const rawXml = new XMLSerializer()
    .serializeToString(clone)
    .replaceAll('var(--accent)', '#9fc7b8')
    .replaceAll('var(--warning)', '#fbbf24')
    .replaceAll('var(--border-strong)', '#6c746e')
    .replaceAll('var(--text-secondary)', '#c9cbc2')
    .replaceAll('var(--text-primary)', '#e3e2da');

  const img = new Image();
  const svgBlob = new Blob([rawXml], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  img.onload = () => {
    ctx.fillStyle = '#161c1a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e3e2da';
    ctx.font = '600 18px sans-serif';
    ctx.fillText(opts.title, 28, 34);
    ctx.fillStyle = '#9fc7b8';
    ctx.font = '500 13px monospace';
    ctx.fillText(
      `[${getProvenanceLabel(opts.source)}]  ${opts.yAxisLabel} vs ${opts.xAxisLabel}`,
      28,
      58
    );
    ctx.drawImage(img, 20, 74, w - 40, h - 96);
    URL.revokeObjectURL(svgUrl);

    canvas.toBlob((blob) => {
      if (!blob) return;
      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(dlUrl);
    }, 'image/png');
  };
  img.onerror = () => {
    URL.revokeObjectURL(svgUrl);
  };
  img.src = svgUrl;
}

export function ChartStub(opts: ChartStubOptions): HTMLElement {
  const wrap = document.createElement('section');
  wrap.className = 'chart-stub';

  const header = document.createElement('div');
  header.className = 'chart-stub__header';
  const heading = document.createElement('h3');
  heading.textContent = opts.title;

  const actions = document.createElement('div');
  actions.className = 'btn-row';
  actions.append(ProvenanceBadge(opts.source));
  header.append(heading, actions);
  wrap.append(header);

  const mode = opts.mode ?? 'bar';
  const numericPts = opts.points.filter(
    (p): p is ChartPoint & { readonly xNumeric: number } =>
      typeof p.xNumeric === 'number' && Number.isFinite(p.xNumeric) && Number.isFinite(p.yValue)
  );

  const reg =
    opts.showRegression && numericPts.length >= 2
      ? linearRegression(
          numericPts.map((p) => p.xNumeric),
          numericPts.map((p) => p.yValue)
        )
      : null;

  if (reg && Number.isFinite(reg.slope)) {
    const regInfo = document.createElement('p');
    regInfo.className = 'chart-regression';
    const unitTag = opts.slopeUnit ? ` ${opts.slopeUnit}` : '';
    const sign = reg.intercept >= 0 ? '+' : '−';
    regInfo.textContent = `Linear fit: slope = ${formatCoef(reg.slope)}${unitTag}, y = ${formatCoef(reg.slope)}x ${sign} ${formatCoef(Math.abs(reg.intercept))}, R² = ${reg.r2.toFixed(4)}`;
    wrap.append(regInfo);
  } else {
    const note = document.createElement('p');
    note.className = 'muted-text';
    note.textContent = 'Plotted measurement series with accessible tabular readout below.';
    wrap.append(note);
  }

  if (opts.points.length > 0) {
    const width = 460;
    const height = 180;
    const padL = 52;
    const padR = 16;
    const padT = 16;
    const padB = 28;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    let seriesMarkup = '';
    const ys = opts.points.map((p) => p.yValue).filter((v) => Number.isFinite(v));
    const minY = mode === 'bar' ? 0 : Math.min(0, ...ys);
    const rawMaxY = ys.length > 0 ? Math.max(...ys) : 1;
    const maxY = rawMaxY <= minY ? minY + 1 : rawMaxY;

    const mapY = (y: number) => padT + (1 - (y - minY) / (maxY - minY)) * plotH;

    if (mode === 'bar') {
      const step = plotW / opts.points.length;
      const barW = Math.max(8, Math.floor(step) - 6);
      seriesMarkup = opts.points
        .map((p, idx) => {
          const x = padL + idx * step + (step - barW) / 2;
          const base = mapY(0);
          const yTop = mapY(p.yValue);
          const barH = Math.max(0, base - yTop);
          return `<rect x="${x.toFixed(1)}" y="${yTop.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" fill="var(--accent)" rx="2" />`;
        })
        .join('');
    } else {
      const xs =
        numericPts.length === opts.points.length
          ? numericPts.map((p) => p.xNumeric)
          : opts.points.map((_, i) => i);
      const minX = Math.min(...xs);
      const rawMaxX = Math.max(...xs);
      const maxX = rawMaxX <= minX ? minX + 1 : rawMaxX;
      const mapX = (x: number) => padL + ((x - minX) / (maxX - minX)) * plotW;

      const coords = opts.points.map((p, i) => ({
        cx: mapX(xs[i] ?? i),
        cy: mapY(p.yValue)
      }));

      if (reg && Number.isFinite(reg.slope)) {
        const rx1 = mapX(minX);
        const ry1 = mapY(reg.slope * minX + reg.intercept);
        const rx2 = mapX(maxX);
        const ry2 = mapY(reg.slope * maxX + reg.intercept);
        seriesMarkup += `<line x1="${rx1.toFixed(1)}" y1="${ry1.toFixed(1)}" x2="${rx2.toFixed(1)}" y2="${ry2.toFixed(1)}" stroke="var(--warning)" stroke-width="2" stroke-dasharray="5 3" />`;
      }

      if (mode === 'line' && coords.length >= 2) {
        const d = coords
          .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.cx.toFixed(1)} ${c.cy.toFixed(1)}`)
          .join(' ');
        seriesMarkup += `<path d="${d}" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linejoin="round" />`;
      }
      seriesMarkup += coords
        .map(
          (c) =>
            `<circle cx="${c.cx.toFixed(1)}" cy="${c.cy.toFixed(1)}" r="3.4" fill="var(--accent)" />`
        )
        .join('');
    }

    const svgWrap = document.createElement('div');
    svgWrap.className = 'chart-stub__svg';
    svgWrap.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" role="img"
        aria-label="${escapeXml(opts.title)}: ${escapeXml(opts.yAxisLabel)} versus ${escapeXml(opts.xAxisLabel)}">
        <line x1="${padL}" y1="${padT + plotH}" x2="${width - padR}" y2="${padT + plotH}" stroke="var(--border-strong)" stroke-width="1.5" />
        <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="var(--border-strong)" stroke-width="1.5" />
        <text x="${padL - 6}" y="${padT + 8}" text-anchor="end" fill="var(--text-secondary)" font-size="10">${escapeXml(formatCoef(maxY))}</text>
        <text x="${padL - 6}" y="${padT + plotH}" text-anchor="end" fill="var(--text-secondary)" font-size="10">${escapeXml(formatCoef(minY))}</text>
        <text x="${padL + plotW / 2}" y="${height - 6}" text-anchor="middle" fill="var(--text-secondary)" font-size="10">${escapeXml(opts.xAxisLabel)}</text>
        ${seriesMarkup}
      </svg>
    `;
    wrap.append(svgWrap);

    const svgEl = svgWrap.querySelector('svg');
    if (svgEl) {
      const pngName =
        opts.exportFilename ??
        `${
          opts.title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || 'chart'
        }.png`;
      const pngBtn = Button({
        label: 'Export PNG',
        onClick: () => exportChartPng(opts, svgEl, pngName)
      });
      pngBtn.classList.add('btn--compact');
      actions.append(pngBtn);
    }
  }

  // Mandatory accessible text table alternative
  const tableEl = Table({
    caption: `${opts.title} (${opts.xAxisLabel} vs ${opts.yAxisLabel})`,
    columns: [opts.xAxisLabel, opts.yAxisLabel],
    rows:
      opts.points.length > 0
        ? opts.points.map((p) => [p.xLabel, formatCoef(p.yValue)])
        : [['No data yet', '0']]
  });
  wrap.append(tableEl);
  return wrap;
}
