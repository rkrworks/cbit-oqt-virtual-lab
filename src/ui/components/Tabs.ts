export interface TabItem {
  readonly id: string;
  readonly label: string;
  readonly content: HTMLElement;
}

export function Tabs(items: readonly TabItem[], ariaLabel: string): HTMLDivElement {
  const root = document.createElement('div');
  root.className = 'tabs';

  const bar = document.createElement('div');
  bar.className = 'tabs__bar';
  bar.setAttribute('role', 'tablist');
  bar.setAttribute('aria-label', ariaLabel);

  const panelsHost = document.createElement('div');
  panelsHost.className = 'tabs__panels';

  const buttons: HTMLButtonElement[] = [];
  const panels: HTMLElement[] = [];

  const activate = (index: number) => {
    buttons.forEach((b, i) => {
      const active = i === index;
      b.setAttribute('aria-selected', String(active));
      b.tabIndex = active ? 0 : -1;
      b.classList.toggle('tabs__btn--active', active);
    });
    panels.forEach((p, i) => {
      p.hidden = i !== index;
    });
  };

  items.forEach((item, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tabs__btn';
    btn.id = `tab-btn-${item.id}`;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-controls', `tab-panel-${item.id}`);
    btn.textContent = item.label;
    btn.addEventListener('click', () => activate(idx));
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const next = (idx + 1) % items.length;
        activate(next);
        buttons[next]?.focus();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prev = (idx - 1 + items.length) % items.length;
        activate(prev);
        buttons[prev]?.focus();
      }
    });

    const panel = document.createElement('div');
    panel.id = `tab-panel-${item.id}`;
    panel.className = 'tabs__panel';
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', btn.id);
    panel.append(item.content);

    buttons.push(btn);
    panels.push(panel);
    bar.append(btn);
    panelsHost.append(panel);
  });

  if (items.length > 0) activate(0);
  root.append(bar, panelsHost);
  return root;
}
