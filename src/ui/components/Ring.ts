/**
 * Accessible progress ring component (numeric percentage always shown alongside SVG).
 */
export function Ring(percent: number, label: string): HTMLDivElement {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const r = 18;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - clamped / 100);

  const wrap = document.createElement('div');
  wrap.className = 'progress-ring';
  wrap.setAttribute('role', 'img');
  wrap.setAttribute('aria-label', `${label}: ${clamped}%`);

  wrap.innerHTML = `
    <svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true">
      <circle cx="23" cy="23" r="${r}" fill="none" stroke="var(--border-strong)" stroke-width="4" />
      <circle cx="23" cy="23" r="${r}" fill="none" stroke="var(--accent)" stroke-width="4"
        stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"
        transform="rotate(-90 23 23)" stroke-linecap="round" />
    </svg>
    <span class="progress-ring__text">${clamped}%</span>
  `;
  return wrap;
}
