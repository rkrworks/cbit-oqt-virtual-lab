import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { AppRegistry } from '../../src/app/registry.js';
import { createHashRouter, parseHashRoute } from '../../src/app/router.js';
import {
  loadExperiments,
  parseExperimentsCatalog,
  resetExperimentsCache
} from '../../src/core/data/loadExperiments.js';
import { createExp01Definition } from '../../src/experiments/exp-01-torsional-pendulum/definition.js';

describe('app/router', () => {
  it('parses home, experiments list, experiment detail, feature, and 404 routes', () => {
    expect(parseHashRoute('')).toEqual({ view: 'home' });
    expect(parseHashRoute('#/')).toEqual({ view: 'home' });
    expect(parseHashRoute('#/experiments')).toEqual({ view: 'experiments' });
    expect(parseHashRoute('#/experiments/exp-01')).toEqual({ view: 'experiment', id: 'exp-01' });
    expect(parseHashRoute('#/features/exam')).toEqual({ view: 'feature', route: '/features/exam' });
    expect(parseHashRoute('#/unknown/path')).toEqual({ view: 'not-found', path: '/unknown/path' });
  });

  it('calls dispose() on the previous experiment/view when navigating to another route', () => {
    const disposeSpy = vi.fn();
    window.location.hash = '#/experiments/exp-01';
    const router = createHashRouter((route) => {
      if (route.view === 'experiment') {
        return disposeSpy;
      }
      return undefined;
    });
    router.start();
    expect(disposeSpy).not.toHaveBeenCalled();

    router.navigate('#/experiments');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(disposeSpy).toHaveBeenCalledTimes(1);
    router.dispose();
  });
});

describe('app/registry & feature isolation rule', () => {
  it('registers features, rejects duplicates, and enforces requires dependencies', () => {
    const reg = new AppRegistry();
    reg.registerFeature({
      id: 'base-feat',
      title: 'Base',
      route: '/features/base',
      mount: () => undefined
    });
    expect(() =>
      reg.registerFeature({
        id: 'base-feat',
        title: 'Dup',
        route: '/features/dup',
        mount: () => undefined
      })
    ).toThrow(/already registered/);

    expect(() =>
      reg.registerFeature({
        id: 'child',
        title: 'Child',
        route: '/features/child',
        requires: ['missing'],
        mount: () => undefined
      })
    ).toThrow(/unregistered feature/);

    reg.registerFeature({
      id: 'child',
      title: 'Child',
      route: '/features/child',
      requires: ['base-feat'],
      mount: () => undefined
    });
    expect(reg.getFeatureByRoute('/features/child')?.id).toBe('child');
  });

  it('fails if any feature under src/features/<A>/ imports directly from src/features/<B>/', () => {
    const featuresRoot = resolve(process.cwd(), 'src/features');
    if (!existsSync(featuresRoot)) return;
    const subdirs = readdirSync(featuresRoot).filter((d) =>
      statSync(join(featuresRoot, d)).isDirectory()
    );
    const violations: string[] = [];

    for (const featName of subdirs) {
      const featDir = join(featuresRoot, featName);
      const stack = [featDir];
      while (stack.length > 0) {
        const cur = stack.pop();
        if (!cur) continue;
        for (const entry of readdirSync(cur)) {
          const full = join(cur, entry);
          if (statSync(full).isDirectory()) {
            stack.push(full);
          } else if (full.endsWith('.ts')) {
            const content = readFileSync(full, 'utf8');
            const imports = content.matchAll(/from\s+['"]([^'"]+)['"]/g);
            for (const m of imports) {
              const spec = m[1] ?? '';
              if (
                spec.includes('/features/') ||
                (spec.startsWith('../') && !spec.startsWith('../../'))
              ) {
                violations.push(`${full} imports "${spec}"`);
              }
            }
          }
        }
      }
    }
    expect(violations).toEqual([]);
  });
});

describe('core/data validation', () => {
  it('validates all 15 experiments and rejects corrupted ordering', () => {
    const catalog = loadExperiments();
    expect(catalog.experiments).toHaveLength(15);
    const broken = structuredClone(catalog);
    const first = broken.experiments[0];
    if (first) (first as { id: string }).id = 'exp-99';
    expect(() => parseExperimentsCatalog(broken)).toThrow();
    resetExperimentsCache();
    const exp01 = createExp01Definition();
    expect(exp01.id).toBe('exp-01');
    expect(exp01.status).toBe('beta');
  });
});
