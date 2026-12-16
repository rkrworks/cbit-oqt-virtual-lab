# Deployment Guide (`oqt-lab` on Vercel)

This checklist documents how to deploy the CBIT OQT Virtual Lab static bundle (`oqt-lab`) to Vercel while preserving PWA offline support, hash routing, `?lab=` deep links, and true HTTP 404 responses.

## 1. Vercel Project Configuration

Settings codified in [vercel.json](../vercel.json):

| Setting | Value | Reason |
| :--- | :--- | :--- |
| Framework Preset | `vite` | Auto-configures Vite static asset caching under `/assets/*` |
| Install Command | `npm ci` | Uses pinned `package-lock.json` versions |
| Build Command | `npm run build` | Runs Vite production bundler + `vite-plugin-pwa` Workbox generator |
| Output Directory | `dist` | Serves `index.html`, `manifest.webmanifest`, `sw.js`, `assets/`, and icons |
| Node.js Version | `20.x` (matches `.nvmrc`) | Ensures deterministic builds |

### Routing & Rewrites Note
- The application uses **hash-based routing** (`#/`, `#/workbench`, `#/workbench/exp-NN`, `#/experiments`, `#/experiments/exp-01` .. `#/experiments/exp-15`, `#/features/...`).
- Deep links such as `/?lab=exp-05` (or `/?lab=exp-05#/experiments`) resolve cleanly to `#/experiments/exp-05` on startup.
- **Do NOT add a catch-all rewrite** (`/(.*) -> /index.html`). All valid app routes load `/index.html` cleanly with `#/...` hashes, whereas invalid server paths (`/non-existent`) intentionally return HTTP `404` while unknown in-app hash routes (`#/unknown`) render the accessible 404 view.
- `sw.js` carries `Cache-Control: public, max-age=0, must-revalidate` in `vercel.json` so prompt-based Workbox PWA updates detect new builds reliably without silent mid-session page reloads.

## 2. Pre-Deploy Gate (Required Locally)

Run from the repository root:

```bash
npm ci
npm run verify
```

Confirm all gates exit `0`:
1. `typecheck` (`tsc --noEmit`), `lint` (`eslint . --max-warnings=0`), and `format:check`.
2. `test` (Vitest unit, handbook physics worked examples, 3D structural apparatus label registry & disposal tests, link-integrity tests).
3. `check:data` and `check:links` (validates `index.html`, all TS routes/anchors, markdown links, `0` external runtime HTTP(S) URLs, main JS `< 150 KiB` gzipped, Workbox precache `< 600 KiB`).
4. `test:e2e` (Playwright across all 15 experiments, `#/workbench`, `?lab=` deep links, light & dark `axe-core` accessibility, 20-switch memory leak check, and offline PWA reload).

## 3. Preview Deployment & Pre-Promotion Verification

Push to a branch or trigger a preview deployment with Vercel CLI:

```bash
npx vercel
```

Verify the preview URL before promoting:
1. Open the preview URL on desktop (`1280px`) and mobile (`390px`), and test both Light and Dark themes.
2. Check every sidebar, footer, and mobile tab link (`#/`, `#/workbench`, `#/experiments`, `#/experiments/exp-01`..`exp-15`) — confirm zero 404s.
3. Open `/?lab=exp-05` and `/?lab=exp-05#/experiments` — confirm both land on Experiment 05 (`Diffraction Grating`).
4. Open DevTools -> Network -> check Offline -> reload `#/`, `#/workbench`, and `#/experiments/exp-01` to confirm the Workbox service worker serves cached assets cleanly.
5. Verify a non-existent path (`/this-route-does-not-exist`) returns HTTP `404`, and `#/this-route-does-not-exist` renders the in-app 404 screen with Home & Workbench links.

## 4. Promote to Production

Once the preview passes every check:

```bash
npx vercel --prod
```

Or merge the pull request into `main` so Vercel's Git integration builds and promotes `dist/` automatically to `cbit-oqt-virtual-lab.vercel.app`.
