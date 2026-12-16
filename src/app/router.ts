/**
 * Contract F: Hash-only router (#/, #/workbench, #/workbench/exp-NN, #/experiments,
 * #/experiments/exp-NN, #/features/<id>, 404).
 * Always invokes dispose() on the previous active view/experiment before mounting the next route.
 * Deep link ?lab=<id> takes precedence on startup even when a hash is already present (M4).
 */

export type RouteMatch =
  | { readonly view: 'home' }
  | { readonly view: 'workbench'; readonly selectedId?: string }
  | { readonly view: 'experiments' }
  | { readonly view: 'experiment'; readonly id: string }
  | { readonly view: 'feature'; readonly route: string }
  | { readonly view: 'not-found'; readonly path: string };

export function parseHashRoute(hash: string): RouteMatch {
  const cleaned = hash.replace(/^#/, '').replace(/\/+$/, '') || '/';
  if (cleaned === '/' || cleaned === '/home') {
    return { view: 'home' };
  }
  if (cleaned === '/workbench') {
    return { view: 'workbench' };
  }
  const wbMatch = cleaned.match(/^\/workbench\/(exp-\d{2})$/);
  if (wbMatch && wbMatch[1]) {
    return { view: 'workbench', selectedId: wbMatch[1] };
  }
  if (cleaned === '/experiments') {
    return { view: 'experiments' };
  }
  const expMatch = cleaned.match(/^\/experiments\/(exp-\d{2})$/);
  if (expMatch && expMatch[1]) {
    return { view: 'experiment', id: expMatch[1] };
  }
  if (cleaned.startsWith('/features/')) {
    return { view: 'feature', route: cleaned };
  }
  return { view: 'not-found', path: cleaned };
}

export function resolveLabQueryToHash(labParam: string): string {
  const normalized = labParam.trim().toLowerCase();
  if (normalized === 'catalog' || normalized === 'experiments') {
    return '#/experiments';
  }
  if (normalized === 'workbench') {
    return '#/workbench';
  }
  if (normalized === 'home') {
    return '#/';
  }
  if (/^exp-\d{2}$/.test(normalized)) {
    return `#/experiments/${normalized}`;
  }
  return '#/';
}

export interface RouterHandle {
  start(): void;
  navigate(hashPath: string): void;
  getCurrentRoute(): RouteMatch;
  dispose(): void;
}

export function createHashRouter(
  onRoute: (route: RouteMatch) => (() => void) | undefined
): RouterHandle {
  let activeCleanup: (() => void) | null = null;
  let current: RouteMatch = parseHashRoute(window.location.hash);

  const handleRouteChange = () => {
    const rawHash = window.location.hash;
    // Allow genuine in-page landmark anchors (e.g. #main-content) without replacing the active route
    if (rawHash.startsWith('#') && !rawHash.startsWith('#/') && rawHash.length > 1) {
      const anchorId = rawHash.slice(1);
      const targetEl = document.getElementById(anchorId);
      if (targetEl) {
        targetEl.focus();
        return;
      }
    }

    if (activeCleanup) {
      try {
        activeCleanup();
      } catch (err) {
        console.error('Error disposing previous route:', err);
      }
      activeCleanup = null;
    }
    current = parseHashRoute(rawHash);
    const cleanup = onRoute(current);
    if (typeof cleanup === 'function') {
      activeCleanup = cleanup;
    }
  };

  return {
    start() {
      const labParam = new URLSearchParams(window.location.search).get('lab');
      // M4: Always honor ?lab= deep links on startup, even if a hash is already present
      if (labParam) {
        const target = resolveLabQueryToHash(labParam);
        window.history.replaceState(null, '', `${window.location.pathname}${target}`);
      }
      window.addEventListener('hashchange', handleRouteChange);
      handleRouteChange();
    },
    navigate(hashPath: string) {
      const normalized = hashPath.startsWith('#') ? hashPath : `#${hashPath}`;
      if (window.location.hash === normalized) {
        handleRouteChange();
      } else {
        window.location.hash = normalized;
      }
    },
    getCurrentRoute: () => current,
    dispose() {
      window.removeEventListener('hashchange', handleRouteChange);
      if (activeCleanup) {
        activeCleanup();
        activeCleanup = null;
      }
    }
  };
}
