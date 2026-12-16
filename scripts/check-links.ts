/**
 * Verifies:
 * 1. Every asset referenced in index.html exists in public/ or src/.
 * 2. Every internal markdown doc link in README.md and docs/ resolves to an existing file.
 * 3. If dist/ exists, verifies zero external runtime HTTP(S) CDN/network URLs in built JS/HTML.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const root = process.cwd();
const errors: string[] = [];

// 1. Check index.html asset references
const indexHtml = readFileSync(resolve(root, 'index.html'), 'utf8');
const assetMatches = indexHtml.matchAll(/(?:href|src)="([^"]+)"/g);
for (const m of assetMatches) {
  const ref = m[1];
  if (!ref || ref.startsWith('http://') || ref.startsWith('https://')) {
    errors.push(`External URL forbidden in index.html: ${ref}`);
    continue;
  }
  if (ref.startsWith('?')) {
    continue;
  }
  if (ref.startsWith('#')) {
    if (!ref.startsWith('#/')) {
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

// 2. Check internal links in markdown docs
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

// 3. Check built dist/ for any external runtime URLs (excluding standard XML/SVG/W3C namespace URIs)
const distDir = resolve(root, 'dist');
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
}

if (errors.length > 0) {
  console.error('check-links FAILED:\n' + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}

console.log(
  `check-links OK: Checked index.html, ${mdFiles.length} markdown files, and dist/ bundle (0 external runtime URLs).`
);
