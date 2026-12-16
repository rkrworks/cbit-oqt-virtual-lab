import { existsSync } from 'node:fs';
import { chromium, expect, test } from '@playwright/test';

const CHROME_CANDIDATE =
  process.env['PUPPETEER_EXECUTABLE_PATH'] ??
  '/home/kaushikramravuru/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';

test.describe('Memory stability across 20 experiment switches', () => {
  test('switching experiments 20 times keeps JS heap growth within budget after GC', async () => {
    const browser = await chromium.launch({
      headless: true,
      ...(existsSync(CHROME_CANDIDATE) ? { executablePath: CHROME_CANDIDATE } : {}),
      args: [
        '--js-flags=--expose-gc',
        '--enable-precise-memory-info',
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-webgl'
      ]
    });

    try {
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send('HeapProfiler.enable');

      // Warm up shared bundles & Three.js runtime across first 3 scenes
      for (const n of [1, 2, 3]) {
        const id = `exp-${String(n).padStart(2, '0')}`;
        await page.goto(`http://localhost:4173/#/experiments/${id}`);
        await expect(page.locator('canvas.scene-canvas')).toHaveAttribute('data-webgl', 'true', {
          timeout: 10000
        });
      }

      await cdp.send('HeapProfiler.collectGarbage');
      await page.waitForTimeout(150);
      await cdp.send('HeapProfiler.collectGarbage');
      const baseline = await cdp.send('Runtime.getHeapUsage');

      // Switch experiments 20 times across all 15 scenes
      for (let step = 0; step < 20; step++) {
        const expNum = (step % 15) + 1;
        const id = `exp-${String(expNum).padStart(2, '0')}`;
        await page.goto(`http://localhost:4173/#/experiments/${id}`);
        await expect(page.locator('canvas.scene-canvas')).toHaveAttribute('data-webgl', 'true', {
          timeout: 10000
        });
      }

      await cdp.send('HeapProfiler.collectGarbage');
      await page.waitForTimeout(200);
      await cdp.send('HeapProfiler.collectGarbage');
      const after = await cdp.send('Runtime.getHeapUsage');

      const deltaMB = (after.usedSize - baseline.usedSize) / (1024 * 1024);
      console.log(
        `[memory] baseline=${(baseline.usedSize / (1024 * 1024)).toFixed(2)} MB, after20Switches=${(after.usedSize / (1024 * 1024)).toFixed(2)} MB, delta=${deltaMB.toFixed(2)} MB`
      );
      expect(deltaMB, `Heap grew by ${deltaMB.toFixed(2)} MB across 20 switches`).toBeLessThan(8);
    } finally {
      await browser.close();
    }
  });
});
