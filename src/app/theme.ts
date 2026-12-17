/**
 * Theme Controller for the academic-lab token system (src/styles/tokens.css):
 * Supports 'dark' (default), 'light', and 'system' modes persisted in localStorage.
 */
export type ThemeMode = 'system' | 'dark' | 'light';

const THEME_STORAGE_KEY = 'oqt-lab-theme';

export interface ThemeController {
  getMode(): ThemeMode;
  setMode(mode: ThemeMode): void;
  cycle(): ThemeMode;
}

export function createThemeController(): ThemeController {
  let mode: ThemeMode = 'dark';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      mode = saved;
    }
  } catch {
    /* ignore storage disabled */
  }

  const apply = (m: ThemeMode) => {
    const root = document.documentElement;
    const prefersLight =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: light)').matches;
    const resolved = m === 'system' ? (prefersLight ? 'light' : 'dark') : m;
    root.setAttribute('data-theme', resolved);
    root.dataset.tone = resolved;
  };

  apply(mode);

  return {
    getMode: () => mode,
    setMode(next: ThemeMode) {
      mode = next;
      apply(next);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        /* ignore */
      }
    },
    cycle() {
      const order: readonly ThemeMode[] = ['dark', 'light', 'system'];
      const next = order[(order.indexOf(mode) + 1) % order.length] ?? 'dark';
      this.setMode(next);
      return next;
    }
  };
}
