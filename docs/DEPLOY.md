# Deployment Guide (`oqt-lab` on Vercel)

This checklist documents how to deploy the CBIT OQT Virtual Lab static bundle (`oqt-lab`) to Vercel while preserving PWA offline support, hash routing, and true HTTP 404 responses.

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
- The application uses **hash-based routing** (`#/`, `#/experiments`, `#/experiments/exp-01` .. `#/experiments/exp-15`, `#/features/...`).
- **Do NOT add a catch-all rewrite** (`/(.*) -> /index.html`). All valid app routes load `/index.html` cleanly with `#/...` hashes, whereas invalid server paths (`/non-existent`) intentionally return HTTP `404` while unknown in-app hash routes (`#/unknown`) render the accessible 404 view.
- `sw.js` carries `Cache-Control: public, max-age=0, must-revalidate` in `vercel.json` so prompt-based Workbox PWA updates detect new builds reliably without silent mid-session page reloads.

## 2. Pre-Deploy Gate (Required Locally)

Run from `site/`:

```bash
npm run verify
```

Confirm all gates exit `0`:
1. `typecheck` (`tsc --noEmit`), `lint` (`eslint . --max-warnings=0`), and `format:check`.
2. `test` (Vitest unit, handbook physics worked examples, 3D structural apparatus label registry & disposal tests).
3. `check:data` and `check:links` (`0` external runtime HTTP(S) URLs).
4. `test:e2e` (Playwright across all 15 experiments, `axe-core` accessibility on Home + Catalog + all 15 labs, 20-switch memory leak check, and offline PWA reload).

## 3. Preview Deployment & Pre-Promotion Verification

Push to a branch or trigger a preview deployment with Vercel CLI:

```bash
vercel deploy
```

Inspect the returned preview URL (`https://...vercel.app`) before promoting to production:
- Load `/#/` and verify zero console errors, zero failed network requests, and valid fonts/icons/styles.
- Verify `/manifest.webmanifest` returns HTTP `200` and `/sw.js` returns HTTP `200`.
- Visit an experiment route (`/#/experiments/exp-01` and `/#/experiments/exp-15`), adjust a parameter slider, trigger a reading, plot, and export CSV/PNG.
- Confirm an unknown path returns HTTP `404` and `#/unknown-route` shows the in-app 404 recovery page.
- Go offline in DevTools (after SW activation) and reload to confirm full offline operation.

## 4. Production Promotion & Rollback

Promote via Git merge/push to `main` (auto-deploys linked Vercel Git project) or CLI:

```bash
vercel --prod
```

To roll back immediately to a known-good previous deployment ID (`dpl_...`):

```bash
vercel rollback <previous-deployment-url-or-id>
```
