/**
 * Accessibility utilities:
 * - Screen-reader live region announcer
 * - Focus management & focus trap helper for modals
 * - Global keyboard shortcut manager that ignores events while typing in form controls
 */

export interface LiveAnnouncer {
  announce(message: string, politeness?: 'polite' | 'assertive'): void;
  dispose(): void;
}

export function createLiveAnnouncer(parent: HTMLElement = document.body): LiveAnnouncer {
  const politeEl = document.createElement('div');
  politeEl.className = 'sr-only';
  politeEl.setAttribute('aria-live', 'polite');
  politeEl.setAttribute('aria-atomic', 'true');
  politeEl.id = 'oqt-live-polite';

  const assertiveEl = document.createElement('div');
  assertiveEl.className = 'sr-only';
  assertiveEl.setAttribute('aria-live', 'assertive');
  assertiveEl.setAttribute('aria-atomic', 'true');
  assertiveEl.id = 'oqt-live-assertive';

  parent.append(politeEl, assertiveEl);

  return {
    announce(message: string, politeness: 'polite' | 'assertive' = 'polite') {
      const target = politeness === 'assertive' ? assertiveEl : politeEl;
      target.textContent = '';
      window.setTimeout(() => {
        target.textContent = message;
      }, 20);
    },
    dispose() {
      politeEl.remove();
      assertiveEl.remove();
    }
  };
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

export interface ShortcutRegistration {
  readonly key: string;
  readonly altKey?: boolean;
  readonly ctrlKey?: boolean;
  readonly description: string;
  readonly handler: () => void;
}

export class ShortcutManager {
  private readonly shortcuts: ShortcutRegistration[] = [];
  private readonly onKeyDown: (e: KeyboardEvent) => void;

  constructor(target: Window | Document = window) {
    this.onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      for (const sc of this.shortcuts) {
        if (
          e.key.toLowerCase() === sc.key.toLowerCase() &&
          Boolean(sc.altKey) === e.altKey &&
          Boolean(sc.ctrlKey) === e.ctrlKey
        ) {
          e.preventDefault();
          sc.handler();
          return;
        }
      }
    };
    target.addEventListener('keydown', this.onKeyDown as EventListener);
  }

  public register(shortcut: ShortcutRegistration): () => void {
    this.shortcuts.push(shortcut);
    return () => {
      const idx = this.shortcuts.indexOf(shortcut);
      if (idx >= 0) this.shortcuts.splice(idx, 1);
    };
  }

  public list(): readonly ShortcutRegistration[] {
    return [...this.shortcuts];
  }

  public dispose(target: Window | Document = window): void {
    target.removeEventListener('keydown', this.onKeyDown as EventListener);
    this.shortcuts.length = 0;
  }
}

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
  ].join(',');
  return Array.from(container.querySelectorAll<HTMLElement>(selector));
}

export function trapFocus(container: HTMLElement, onEscape?: () => void): () => void {
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      onEscape?.();
      return;
    }
    if (e.key !== 'Tab') return;
    const focusables = getFocusableElements(container);
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };
  container.addEventListener('keydown', handleKeyDown);
  return () => container.removeEventListener('keydown', handleKeyDown);
}
