/**
 * Theme manager supporting light / dark / system modes and respecting prefers-color-scheme.
 */
export type ThemeMode = 'system' | 'light' | 'dark';

const THEME_STORAGE_KEY = 'oqt-lab-theme';

export interface ThemeController {
  getMode(): ThemeMode;
  getResolvedTheme(): 'light' | 'dark';
  setMode(mode: ThemeMode): void;
  cycle(): ThemeMode;
  subscribe(listener: (resolved: 'light' | 'dark', mode: ThemeMode) => void): () => void;
}

export function createThemeController(): ThemeController {
  let mode: ThemeMode = 'system';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      mode = saved;
    }
  } catch {
    // Ignore storage access errors
  }

  const listeners = new Set<(resolved: 'light' | 'dark', m: ThemeMode) => void>();

  const mediaQuery =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: light)')
      : null;

  const resolve = (m: ThemeMode): 'light' | 'dark' => {
    if (m === 'light' || m === 'dark') return m;
    return mediaQuery?.matches ? 'light' : 'dark';
  };

  const apply = () => {
    const resolved = resolve(mode);
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.setAttribute('data-theme-mode', mode);
    listeners.forEach((fn) => fn(resolved, mode));
  };

  mediaQuery?.addEventListener('change', () => {
    if (mode === 'system') apply();
  });

  apply();

  return {
    getMode: () => mode,
    getResolvedTheme: () => resolve(mode),
    setMode(next: ThemeMode) {
      mode = next;
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, mode);
      } catch {
        // Ignore storage errors
      }
      apply();
    },
    cycle() {
      const order: readonly ThemeMode[] = ['system', 'dark', 'light'];
      const next = order[(order.indexOf(mode) + 1) % order.length] ?? 'system';
      this.setMode(next);
      return next;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}
