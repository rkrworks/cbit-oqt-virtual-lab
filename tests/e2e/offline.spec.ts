import { expect, test } from '@playwright/test';

test.describe('Offline PWA load after first visit', () => {
  test('caches build via service worker and reloads cleanly while offline', async ({
    page,
    context
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // Wait for Workbox service worker to register and become active
    await page.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        if (!reg.active) {
          throw new Error('Service worker not active');
        }
      }
    });

    // Reload once so the active SW controls the client
    await page.reload();
    await page.waitForLoadState('networkidle');

    const swState = await page.evaluate(async () => {
      const hasController = Boolean(navigator.serviceWorker?.controller);
      const cacheNames = await caches.keys();
      let cachedCount = 0;
      for (const name of cacheNames) {
        const cache = await caches.open(name);
        const keys = await cache.keys();
        cachedCount += keys.length;
      }
      return { hasController, cacheNames, cachedCount };
    });

    expect(swState.hasController).toBe(true);
    expect(swState.cacheNames.some((n) => n.startsWith('oqt-lab-v'))).toBe(true);
    expect(swState.cachedCount).toBeGreaterThanOrEqual(5);

    // Block all network requests to simulate offline connectivity without tripping
    // Firefox's Services.io.offline bypass of Service Worker fetch interception.
    await context.route('**/*', (route) => route.abort('internetdisconnected'));

    // Reload completely from Workbox precache (zero network responses allowed)
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Optics & Quantum Technology Virtual Lab'
    );

    // Navigate to Exp 01 while offline
    await page.goto('/#/experiments/exp-01');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Torsional Pendulum');

    // Verify offline/online badge updates on browser connectivity events
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await expect(page.locator('#offline-status-badge')).toHaveText('Offline');
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(page.locator('#offline-status-badge')).toHaveText('Online');

    await context.unroute('**/*');
  });
});
