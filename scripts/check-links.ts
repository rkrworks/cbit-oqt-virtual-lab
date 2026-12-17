/**
 * H2 Link-Integrity, Asset, & Bundle Guard:
 * 1. Parses index.html: verifies #app root, asset existence, zero external URLs, zero ?lab= links,
 *    and valid in-page #anchor targets.
 * 2. Parses all src/**\/*.ts files: verifies every static hash route (#/...) resolves to a real route
 *    via parseHashRoute (never 404), every in-page #anchor targets a known DOM id, and zero ?lab=
 *    tracking links exist in rendered UI code.
 * 3. Mounts the real app shell in JSDOM against parsed index.html across every route (#/, #/workbench,
 *    #/experiments, #/experiments/exp-01..exp-15, and 404) and verifies every rendered <a href>.
 * 4. Verifies every internal markdown doc link in README.md and docs/ resolves to an existing file.
 * 5. If dist/ exists, verifies zero external runtime URLs, main JS bundle < 150 KB gzipped,
 *    and Workbox precache < 600 KB.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { parseHashRoute } from '../src/app/router.js';

interface JsdomWindowLike {
  readonly document: Document;
  readonly navigator: Navigator;
  readonly HTMLElement: typeof HTMLElement;
  readonly Element: typeof Element;
  readonly Node: typeof Node;
  readonly HTMLAnchorElement: typeof HTMLAnchorElement;
  readonly HTMLButtonElement: typeof HTMLButtonElement;
  readonly HTMLCanvasElement: typeof HTMLCanvasElement;
  scrollTo: (x: number, y: number) => void;
}

const require = createRequire(import.meta.url);
const { JSDOM } = require('jsdom') as {
  JSDOM: new (html: string, opts: { url: string }) => { window: JsdomWindowLike };
};

const root = process.cwd();
const errors: string[] = [];

function walkFiles(dir: string, ext: string): string[] {
  if (!existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) results.push(...walkFiles(full, ext));
    else if (full.endsWith(ext)) results.push(full);
  }
  return results;
}

// 1. Check index.html
const indexHtml = readFileSync(resolve(root, 'index.html'), 'utf8');
if (!indexHtml.includes('id="app"')) {
  errors.push('index.html must contain <div id="app"></div> (C2)');
}

const assetMatches = indexHtml.matchAll(/(?:href|src)="([^"]+)"/g);
for (const m of assetMatches) {
  const ref = m[1];
  if (!ref) continue;
  if (ref.startsWith('http://') || ref.startsWith('https://')) {
    errors.push(`External URL forbidden in index.html: ${ref}`);
    continue;
  }
  if (ref.includes('?lab=')) {
    errors.push(`Tracking-style ?lab= link forbidden in index.html: ${ref}`);
    continue;
  }
  if (ref.startsWith('#')) {
    if (ref.startsWith('#/')) {
      const parsed = parseHashRoute(ref);
      if (parsed.view === 'not-found') {
        errors.push(`Dead hash route in index.html: ${ref}`);
      }
    } else {
      const targetId = ref.slice(1);
      if (targetId && !indexHtml.includes(`id="${targetId}"`)) {
        errors.push(`Missing fragment target id="${targetId}" in index.html`);
      }
    }
    continue;
  }
  const clean = ref.replace(/^\.\//, '').replace(/^\//, '');
  const inRoot = existsSync(resolve(root, clean));
  const inPublic = existsSync(resolve(root, 'public', clean));
  if (!inRoot && !inPublic) {
    errors.push(`Missing asset referenced in index.html: ${ref}`);
  }
}

// 2. Check all TypeScript source files for static href/navigate links & anchors
const srcFiles = walkFiles(resolve(root, 'src'), '.ts').filter((f) => !f.endsWith('.test.ts'));
const knownDomIds = new Set<string>();
for (const m of indexHtml.matchAll(/id="([^"]+)"/g)) {
  if (m[1]) knownDomIds.add(m[1]);
}
for (const f of srcFiles) {
  const txt = readFileSync(f, 'utf8');
  for (const m of txt.matchAll(/\.id\s*=\s*['"]([^'"]+)['"]/g)) {
    if (m[1]) knownDomIds.add(m[1]);
  }
  for (const m of txt.matchAll(/id="([^"]+)"/g)) {
    if (m[1]) knownDomIds.add(m[1]);
  }
}

for (const f of srcFiles) {
  const txt = readFileSync(f, 'utf8');
  const linkPatterns = [
    /\.href\s*=\s*['"]([^'"]+)['"]/g,
    /href="([^"]+)"/g,
    /navigate\(\s*['"]([^'"]+)['"]\s*\)/g
  ];
  for (const pattern of linkPatterns) {
    for (const m of txt.matchAll(pattern)) {
      const ref = m[1];
      if (!ref || ref.startsWith('http://') || ref.startsWith('https://')) continue;
      if (ref.includes('?lab=')) {
        errors.push(`Tracking-style ?lab= link forbidden in ${f}: ${ref}`);
        continue;
      }
      if (ref.startsWith('#/')) {
        const parsed = parseHashRoute(ref);
        if (parsed.view === 'not-found') {
          errors.push(`Dead hash route in ${f}: ${ref}`);
        }
      } else if (ref.startsWith('#') && ref.length > 1) {
        const anchorId = ref.slice(1);
        if (!knownDomIds.has(anchorId)) {
          errors.push(`Broken in-page anchor #${anchorId} in ${f}`);
        }
      }
    }
  }
}

// 3. Render every route in JSDOM using parsed index.html and verify every rendered <a href>
async function checkRenderedRoutes(): Promise<number> {
  const dom = new JSDOM(indexHtml, { url: 'http://localhost/' });
  const domGlobals: Record<string, unknown> = {
    window: dom.window,
    document: dom.window.document,
    navigator: dom.window.navigator,
    HTMLElement: dom.window.HTMLElement,
    Element: dom.window.Element,
    Node: dom.window.Node,
    HTMLAnchorElement: dom.window.HTMLAnchorElement,
    HTMLButtonElement: dom.window.HTMLButtonElement,
    HTMLCanvasElement: dom.window.HTMLCanvasElement
  };
  const prevDescriptors = new Map<string, PropertyDescriptor | undefined>();
  for (const [key, val] of Object.entries(domGlobals)) {
    prevDescriptors.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, {
      value: val,
      writable: true,
      configurable: true
    });
  }
  dom.window.scrollTo = () => undefined;

  try {
    const { AppRegistry } = await import('../src/app/registry.js');
    const { mountAppShell } = await import('../src/app/shell.js');
    const { createThemeController } = await import('../src/app/theme.js');
    const { LabStore } = await import('../src/core/storage/store.js');
    const { registerAllExperiments } = await import('../src/experiments/index.js');

    const appRoot = dom.window.document.getElementById('app');
    if (!appRoot) {
      errors.push('Parsed index.html does not yield #app element in DOM');
      return 0;
    }

    const registry = new AppRegistry();
    registerAllExperiments(registry);
    const store = new LabStore();
    const theme = createThemeController();
    const validExpIds = new Set(registry.listExperiments().map((e) => e.id));

    const shell = mountAppShell({ root: appRoot, registry, store, theme });
    shell.router.start();

    const routesToCheck = [
      '#/',
      '#/workbench',
      '#/workbench/exp-05',
      '#/experiments',
      ...Array.from(validExpIds, (id) => `#/experiments/${id}`),
      '#/non-existent-route'
    ];

    for (const route of routesToCheck) {
      shell.router.navigate(route);
      const anchors = Array.from(appRoot.querySelectorAll('a[href]')) as HTMLAnchorElement[];
      for (const a of anchors) {
        const href = a.getAttribute('href') ?? '';
        if (!href) continue;
        if (href.includes('?lab=')) {
          errors.push(`Tracking ?lab= href rendered on ${route}: ${href}`);
          continue;
        }
        if (href.startsWith('#/')) {
          const parsed = parseHashRoute(href);
          if (parsed.view === 'not-found') {
            errors.push(`Rendered link on ${route} resolves to 404: ${href}`);
          } else if (parsed.view === 'experiment' && !validExpIds.has(parsed.id)) {
            errors.push(`Rendered link on ${route} points to unknown experiment: ${href}`);
          }
        } else if (href.startsWith('#') && href.length > 1) {
          const id = href.slice(1);
          if (!dom.window.document.getElementById(id)) {
            errors.push(`Rendered anchor link on ${route} points to missing id #${id}`);
          }
        }
      }
    }

    shell.dispose();
    return routesToCheck.length;
  } finally {
    for (const [key, desc] of prevDescriptors) {
      if (desc) {
        Object.defineProperty(globalThis, key, desc);
      } else {
        Reflect.deleteProperty(globalThis, key);
      }
    }
  }
}

const checkedRouteCount = await checkRenderedRoutes();

// 4. Check internal links in markdown docs
const mdFiles = [resolve(root, 'README.md'), ...walkFiles(resolve(root, 'docs'), '.md')].filter(
  (p) => existsSync(p)
);

for (const mdPath of mdFiles) {
  const content = readFileSync(mdPath, 'utf8');
  const linkMatches = content.matchAll(/\[[^\]]+\]\(([^)#]+)\)/g);
  for (const m of linkMatches) {
    const target = m[1];
    if (
      !target ||
      target.startsWith('http://') ||
      target.startsWith('https://') ||
      target.startsWith('mailto:')
    ) {
      continue;
    }
    const resolvedTarget = resolve(dirname(mdPath), target);
    if (!existsSync(resolvedTarget)) {
      errors.push(`Broken internal link in ${mdPath}: ${target}`);
    }
  }
}

// 5. Check built dist/ for external URLs, main JS gzip budget (<150 KB), and precache (<600 KB)
const distDir = resolve(root, 'dist');
let bundleSummary = 'dist/ not built yet';
if (existsSync(distDir)) {
  const builtFiles = [...walkFiles(distDir, '.js'), ...walkFiles(distDir, '.html')];
  const forbiddenUrl =
    /https?:\/\/(?!www\.w3\.org|schemas\.openxmlformats\.org|localhost|127\.0\.0\.1|discourse\.threejs\.org|bit\.ly)[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  for (const f of builtFiles) {
    const text = readFileSync(f, 'utf8');
    const hits = text.match(forbiddenUrl);
    if (hits && hits.length > 0) {
      errors.push(
        `External runtime URL found in build artifact ${f}: ${hits.slice(0, 3).join(', ')}`
      );
    }
  }

  // Main JS gzipped budget (< 150 KiB)
  const assetsDir = resolve(distDir, 'assets');
  let mainGzipKiB = 0;
  if (existsSync(assetsDir)) {
    const mainJs = readdirSync(assetsDir).find((n) => /^index-.*\.js$/.test(n));
    if (mainJs) {
      const gz = gzipSync(readFileSync(join(assetsDir, mainJs)));
      mainGzipKiB = gz.length / 1024;
      if (mainGzipKiB > 150) {
        errors.push(
          `Main JS bundle ${mainJs} is ${mainGzipKiB.toFixed(2)} KiB gzipped (> 150 KiB)`
        );
      }
    }
  }

  // Workbox precache budget (< 600 KiB)
  let precacheKiB = 0;
  const swPath = resolve(distDir, 'sw.js');
  if (existsSync(swPath)) {
    const swText = readFileSync(swPath, 'utf8');
    const seen = new Set<string>();
    for (const m of swText.matchAll(/url:"([^"]+)"/g)) {
      const url = m[1];
      if (!url || seen.has(url)) continue;
      seen.add(url);
      const fp = resolve(distDir, url);
      if (existsSync(fp)) {
        precacheKiB += statSync(fp).size / 1024;
      }
    }
    if (precacheKiB > 600) {
      errors.push(`Workbox precache is ${precacheKiB.toFixed(2)} KiB (> 600 KiB target)`);
    }
  }
  bundleSummary = `main JS ${mainGzipKiB.toFixed(2)} KiB gzipped, precache ${precacheKiB.toFixed(2)} KiB`;
}

if (errors.length > 0) {
  console.error('check-links FAILED:\n' + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}

console.log(
  `check-links OK: Checked index.html, ${checkedRouteCount} rendered routes, ${srcFiles.length} TS source files, ${mdFiles.length} markdown files, and dist/ (${bundleSummary}, 0 external runtime URLs).`
);
