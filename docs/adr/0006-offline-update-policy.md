# ADR 0006: Offline PWA Update Policy

- **Status:** Accepted
- **Date:** 2026-12-16

## Context
Students often use the lab during 2.5-hour timed practicals or on unstable campus Wi-Fi. A service worker that silently calls `skipWaiting()` and reloads mid-session could wipe unsaved readings or interrupt an exam attempt.

## Decision
Use `vite-plugin-pwa` (Workbox) with:
- `cacheId: "oqt-lab-v<package.json version>"` and `cleanupOutdatedCaches: true` to precache the real Vite build output.
- `registerType: 'prompt'` so newly installed service workers **never swap silently**. Instead, the shell displays an accessible banner: `"Update available, reload?"` with a `"Reload Now"` button.
- An always-visible Online/Offline status badge that informs the user without blocking any lab functionality.

## Consequences
- Positive: Complete offline operation after the first visit, verified by Playwright.
- Positive: Zero surprise mid-experiment reloads when new versions deploy.
- Trade-off: Users must click `"Reload Now"` (or close/reopen all tabs) to activate a newly deployed build.
