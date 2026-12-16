/**
 * Contract E: Global Error Boundary & user-facing friendly error panel.
 * No raw stack traces are shown to students by default; provides Reload & Copy Error Details.
 */
import { Button } from '../ui/components/Button.js';
import { t } from './i18n.js';

export interface CapturedErrorInfo {
  readonly message: string;
  readonly source?: string;
  readonly stack?: string;
  readonly timestamp: string;
}

export function renderErrorPanel(container: HTMLElement, info: CapturedErrorInfo): void {
  container.innerHTML = '';
  const panel = document.createElement('section');
  panel.className = 'card error-panel';
  panel.setAttribute('role', 'alert');

  const heading = document.createElement('h2');
  heading.textContent = t('error.title');

  const body = document.createElement('p');
  body.textContent = t('error.message');

  const actions = document.createElement('div');
  actions.className = 'btn-row';

  const reloadBtn = Button({
    label: t('error.reload'),
    variant: 'primary',
    onClick: () => window.location.reload()
  });

  const copyBtn = Button({
    label: t('error.copy'),
    onClick: () => {
      const payload = JSON.stringify(info, null, 2);
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        void navigator.clipboard.writeText(payload);
      }
      copyBtn.textContent = 'Copied!';
    }
  });

  actions.append(reloadBtn, copyBtn);
  panel.append(heading, body, actions);
  container.append(panel);
}

export function installGlobalErrorHandlers(onError: (info: CapturedErrorInfo) => void): () => void {
  const handleWindowError = (event: ErrorEvent) => {
    onError({
      message: event.message || 'Unhandled runtime error',
      source: event.filename || undefined,
      stack: event.error instanceof Error ? event.error.stack : undefined,
      timestamp: new Date().toISOString()
    });
  };

  const handleRejection = (event: PromiseRejectionEvent) => {
    const reason = event.reason;
    onError({
      message: reason instanceof Error ? reason.message : String(reason),
      stack: reason instanceof Error ? reason.stack : undefined,
      timestamp: new Date().toISOString()
    });
  };

  window.addEventListener('error', handleWindowError);
  window.addEventListener('unhandledrejection', handleRejection);

  return () => {
    window.removeEventListener('error', handleWindowError);
    window.removeEventListener('unhandledrejection', handleRejection);
  };
}
