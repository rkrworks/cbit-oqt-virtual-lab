/**
 * Contract F: Hash-only router (#/, #/experiments, #/experiments/exp-01, #/features/<id>, 404).
 * Always invokes dispose() on the previous active view/experiment before mounting the next route.
 */

export type RouteMatch =
  | { readonly view: 'home' }
  | { readonly view: 'experiments' }
  | { readonly view: 'experiment'; readonly id: string }
  | { readonly view: 'feature'; readonly route: string }
  | { readonly view: 'not-found'; readonly path: string };

export function parseHashRoute(hash: string): RouteMatch {
  const cleaned = hash.replace(/^#/, '').replace(/\/+$/, '') || '/';
  if (cleaned === '/' || cleaned === '/home') {
    return { view: 'home' };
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
    if (activeCleanup) {
      try {
        activeCleanup();
      } catch (err) {
        console.error('Error disposing previous route:', err);
      }
      activeCleanup = null;
    }
    current = parseHashRoute(window.location.hash);
    const cleanup = onRoute(current);
    if (typeof cleanup === 'function') {
      activeCleanup = cleanup;
    }
  };

  return {
    start() {
      const labParam = new URLSearchParams(window.location.search).get('lab');
      if (labParam && !window.location.hash) {
        const target =
          labParam === 'catalog'
            ? '#/experiments'
            : labParam === 'home'
              ? '#/'
              : /^exp-\d{2}$/.test(labParam)
                ? `#/experiments/${labParam}`
                : '#/';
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
