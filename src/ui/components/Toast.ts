export type ToastKind = 'info' | 'success' | 'warning' | 'error';

export interface ToastManager {
  show(message: string, kind?: ToastKind): void;
  dispose(): void;
}

export function createToastManager(parent: HTMLElement = document.body): ToastManager {
  const region = document.createElement('div');
  region.className = 'toast-region';
  region.setAttribute('aria-live', 'polite');
  region.setAttribute('aria-relevant', 'additions');
  parent.append(region);

  return {
    show(message: string, kind: ToastKind = 'info') {
      const item = document.createElement('div');
      item.className = `toast toast--${kind}`;
      item.setAttribute('role', kind === 'error' ? 'alert' : 'status');
      item.textContent = message;
      region.append(item);
      window.setTimeout(() => {
        item.remove();
      }, 4200);
    },
    dispose() {
      region.remove();
    }
  };
}
