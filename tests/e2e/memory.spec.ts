import { expect, test } from '@playwright/test';

test.describe('Memory & Disposal stability across 20 experiment switches', () => {
  test('switching experiments 20 times mounts cleanly, disposes prior canvases, and logs zero errors', async ({
    page
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await page.setViewportSize({ width: 1280, height: 900 });

    for (let step = 0; step < 20; step += 1) {
      const expNum = (step % 15) + 1;
      const id = `exp-${String(expNum).padStart(2, '0')}`;
      await page.goto(`/#/experiments/${id}`);
      await expect(page.locator('canvas.scene-canvas')).toHaveAttribute(
        'data-engine',
        /three\.js/,
        {
          timeout: 10000
        }
      );
      await expect(page.locator('canvas.scene-canvas')).toHaveCount(1);
    }

    expect(pageErrors).toEqual([]);
  });
});
