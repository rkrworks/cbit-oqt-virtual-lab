import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { AppRegistry } from '../../src/app/registry.js';
import {
  loadExperiments,
  parseExperimentsCatalog,
  resetExperimentsCache
} from '../../src/core/data/loadExperiments.js';
import { createHashRouter, parseHashRoute, resolveLabQueryToHash } from '../../src/app/router.js';
import { registerAllExperiments } from '../../src/experiments/index.js';

describe('Contract F: Hash Router (all routes, workbench, deep-link, 404, dispose)', () => {
  it('parses home, workbench, catalog, all 15 experiments, features, and 404 routes', () => {
    expect(parseHashRoute('')).toEqual({ view: 'home' });
    expect(parseHashRoute('#/')).toEqual({ view: 'home' });
    expect(parseHashRoute('#/home')).toEqual({ view: 'home' });
    expect(parseHashRoute('#/workbench')).toEqual({ view: 'workbench' });
    expect(parseHashRoute('#/workbench/exp-05')).toEqual({
      view: 'workbench',
      selectedId: 'exp-05'
    });
    expect(parseHashRoute('#/experiments')).toEqual({ view: 'experiments' });
    for (let i = 1; i <= 15; i += 1) {
      const id = `exp-${String(i).padStart(2, '0')}`;
      expect(parseHashRoute(`#/experiments/${id}`)).toEqual({ view: 'experiment', id });
    }
    expect(parseHashRoute('#/features/viva-review')).toEqual({
      view: 'feature',
      route: '/features/viva-review'
    });
    expect(parseHashRoute('#/does-not-exist')).toEqual({
      view: 'not-found',
      path: '/does-not-exist'
    });
    expect(parseHashRoute('#workbench')).toEqual({
      view: 'not-found',
      path: 'workbench'
    });
  });

  it('resolves ?lab= query deep links cleanly (M4)', () => {
    expect(resolveLabQueryToHash('exp-05')).toBe('#/experiments/exp-05');
    expect(resolveLabQueryToHash('workbench')).toBe('#/workbench');
    expect(resolveLabQueryToHash('catalog')).toBe('#/experiments');
    expect(resolveLabQueryToHash('home')).toBe('#/');
  });

  it('honors ?lab=exp-05 on startup even when a hash is already present (M4)', () => {
    window.history.replaceState(null, '', '/?lab=exp-05#/experiments');
    const seen: string[] = [];
    const router = createHashRouter((route) => {
      seen.push(route.view === 'experiment' ? `exp:${route.id}` : route.view);
      return undefined;
    });
    router.start();
    expect(window.location.hash).toBe('#/experiments/exp-05');
    expect(window.location.search).toBe('');
    expect(seen).toContain('exp:exp-05');
    router.dispose();
    window.history.replaceState(null, '', '/');
  });

  it('calls dispose() on the previous route before mounting the next route', async () => {
    const disposeSpy = vi.fn();
    const router = createHashRouter(() => disposeSpy);
    router.start();
    router.navigate('#/workbench');
    await new Promise((r) => setTimeout(r, 10));
    expect(disposeSpy).toHaveBeenCalledTimes(1);
    router.navigate('#/experiments/exp-01');
    await new Promise((r) => setTimeout(r, 10));
    expect(disposeSpy).toHaveBeenCalledTimes(2);
    router.dispose();
    expect(disposeSpy).toHaveBeenCalledTimes(3);
  });
});

describe('Contract C: Registry & Feature Isolation', () => {
  it('registers all 15 experiments from data/experiments.json in manual order', () => {
    const registry = new AppRegistry();
    registerAllExperiments(registry);
    const list = registry.listExperiments();
    expect(list).toHaveLength(15);
    expect(list[0]?.id).toBe('exp-01');
    expect(list[14]?.id).toBe('exp-15');
    resetExperimentsCache();
    const cat = loadExperiments();
    expect(cat.experiments).toHaveLength(15);
    const bad = {
      ...cat,
      experiments: [{ ...cat.experiments[0], id: 'exp-99' }, ...cat.experiments.slice(1)]
    };
    expect(() => parseExperimentsCatalog(bad)).toThrow(/Catalog ordering mismatch/);
  });

  it('registers features via registerFeature() and resolves by route', () => {
    const registry = new AppRegistry();
    registry.registerFeature({
      id: 'viva-demo',
      title: 'Viva Demo',
      route: '/features/viva-demo',
      mount: () => undefined
    });
    expect(registry.getFeatureByRoute('/features/viva-demo')?.id).toBe('viva-demo');
    expect(registry.listFeatures()).toHaveLength(1);
  });

  it('enforces zero feature-to-feature imports inside src/features/', () => {
    const featuresDir = resolve(process.cwd(), 'src/features');
    if (!existsSync(featuresDir)) return;
    const walk = (dir: string): string[] => {
      const files: string[] = [];
      for (const entry of readdirSync(dir)) {
        const full = join(dir, entry);
        const st = statSync(full);
        if (st.isDirectory()) files.push(...walk(full));
        else if (full.endsWith('.ts') && !full.endsWith('.test.ts')) files.push(full);
      }
      return files;
    };
    for (const file of walk(featuresDir)) {
      const text = readFileSync(file, 'utf8');
      expect(text).not.toMatch(/from\s+['"]\.\.\/[^'"]*features/);
      expect(text).not.toMatch(/from\s+['"]\.\.\/[a-z0-9-]+\//);
    }
  });
});
