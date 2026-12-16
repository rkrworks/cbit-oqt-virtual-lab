export interface ButtonOptions {
  readonly label: string;
  readonly variant?: 'default' | 'primary' | 'danger';
  readonly type?: 'button' | 'submit' | 'reset';
  readonly ariaLabel?: string;
  readonly onClick?: () => void;
}

export function Button(opts: ButtonOptions): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = opts.type ?? 'button';
  btn.className = `btn${opts.variant && opts.variant !== 'default' ? ` btn--${opts.variant}` : ''}`;
  btn.textContent = opts.label;
  if (opts.ariaLabel) btn.setAttribute('aria-label', opts.ariaLabel);
  if (opts.onClick) btn.addEventListener('click', opts.onClick);
  return btn;
}
