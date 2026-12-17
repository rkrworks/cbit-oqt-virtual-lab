/**
 * H2 Link-Integrity Unit Test:
 * Mounts the full AppShell across Home, Workbench, Catalog, Exp 01, and 404,
 * and asserts every rendered <a href> resolves to a valid non-404 route or existing DOM anchor
 * and that zero ?lab= tracking links exist in the rendered DOM.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRegistry } from '../../src/app/registry.js';
import { parseHashRoute } from '../../src/app/router.js';
import { mountAppShell, type ShellHandle } from '../../src/app/shell.js';
import { createThemeController } from '../../src/app/theme.js';
import { LabStore } from '../../src/core/storage/store.js';
import { registerAllExperiments } from '../../src/experiments/index.js';

describe('H2: Rendered Link Integrity across all core routes', () => {
  let shell: ShellHandle | null = null;

  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    shell?.dispose();
    shell = null;
    document.body.innerHTML = '';
    window.history.replaceState(null, '', '/');
  });

  it('verifies every rendered link on home, workbench, catalog, exp-01, and 404 resolves cleanly', () => {
    const appRoot = document.createElement('div');
    appRoot.id = 'app';
    document.body.append(appRoot);

    const registry = new AppRegistry();
    registerAllExperiments(registry);
    const store = new LabStore();
    const theme = createThemeController();

    shell = mountAppShell({ root: appRoot, registry, store, theme });
    shell.router.start();

    const validExpIds = new Set(registry.listExperiments().map((e) => e.id));
    const routesToAudit = [
      '#/',
      '#/workbench',
      '#/workbench/exp-05',
      '#/experiments',
      ...Array.from(validExpIds, (id) => `#/experiments/${id}`),
      '#/404'
    ];

    for (const route of routesToAudit) {
      shell.router.navigate(route);
      const anchors = Array.from(appRoot.querySelectorAll('a[href]'));
      expect(anchors.length).toBeGreaterThan(0);

      for (const a of anchors) {
        const href = a.getAttribute('href') ?? '';
        expect(href, `Unexpected ?lab= tracking link on ${route}: ${href}`).not.toContain('?lab=');

        if (href.startsWith('#/')) {
          const parsed = parseHashRoute(href);
          expect(parsed.view, `Broken hash route on ${route}: ${href}`).not.toBe('not-found');
          if (parsed.view === 'experiment') {
            expect(validExpIds.has(parsed.id), `Unknown experiment in link: ${href}`).toBe(true);
          }
        } else if (href.startsWith('#') && href.length > 1) {
          const targetId = href.slice(1);
          expect(
            document.getElementById(targetId),
            `Broken in-page anchor ${href} on route ${route}`
          ).not.toBeNull();
        }
      }
    }
  });
});
