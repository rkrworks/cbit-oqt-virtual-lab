import { expect, test } from '@playwright/test';

test.describe('Offline PWA load after first visit', () => {
  test('caches app shell & 3D engine via Workbox and reloads every route cleanly while offline', async ({
    page,
    context
  }) => {
    await page.goto('/#/workbench');
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await expect(page.locator('canvas.scene-canvas')).toBeVisible({ timeout: 10000 });

    // Wait for Workbox service worker to register and become active
    await page.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        if (!reg.active) {
          throw new Error('Service worker not active');
        }
      }
    });

    // Reload once online so the active SW controls the client and caches runtime 3D vendor chunk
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
    expect(swState.cachedCount).toBeGreaterThanOrEqual(10);

    // Block all network requests to simulate offline connectivity without tripping
    // Firefox's Services.io.offline bypass of Service Worker fetch interception.
    await context.route('**/*', (route) => route.abort('internetdisconnected'));

    // Reload every route completely from Workbox caches (zero network responses allowed)
    const routesToVerify = [
      '/#/',
      '/#/workbench',
      '/#/experiments',
      ...Array.from(
        { length: 15 },
        (_, i) => `/#/experiments/exp-${String(i + 1).padStart(2, '0')}`
      )
    ];

    for (const r of routesToVerify) {
      await page.goto(r);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    }

    // Verify offline/online badge updates on browser connectivity events
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await expect(page.locator('#offline-status-badge')).toHaveText('Offline');
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(page.locator('#offline-status-badge')).toHaveText('Online');

    await context.unroute('**/*');
  });
});
