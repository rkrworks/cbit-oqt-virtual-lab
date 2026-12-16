import { trapFocus } from '../a11y.js';
import { Button } from './Button.js';

export interface ModalOptions {
  readonly title: string;
  readonly body: HTMLElement;
  readonly onClose?: () => void;
}

export interface ModalHandle {
  open(): void;
  close(): void;
}

export function createModal(opts: ModalOptions): ModalHandle {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.hidden = true;

  const dialog = document.createElement('div');
  dialog.className = 'modal-dialog';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  const titleId = `modal-title-${Math.random().toString(36).slice(2, 8)}`;
  dialog.setAttribute('aria-labelledby', titleId);

  const header = document.createElement('div');
  header.className = 'modal-dialog__header';

  const heading = document.createElement('h2');
  heading.id = titleId;
  heading.textContent = opts.title;

  let releaseTrap: (() => void) | null = null;
  let previouslyFocused: HTMLElement | null = null;

  const close = () => {
    backdrop.hidden = true;
    releaseTrap?.();
    releaseTrap = null;
    previouslyFocused?.focus();
    opts.onClose?.();
  };

  const closeBtn = Button({ label: 'Close', ariaLabel: 'Close dialog', onClick: close });
  header.append(heading, closeBtn);
  dialog.append(header, opts.body);
  backdrop.append(dialog);
  document.body.append(backdrop);

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  return {
    open() {
      previouslyFocused =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      backdrop.hidden = false;
      releaseTrap = trapFocus(dialog, close);
      closeBtn.focus();
    },
    close
  };
}
