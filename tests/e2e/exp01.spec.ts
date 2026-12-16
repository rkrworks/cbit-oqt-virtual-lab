import { expect, test } from '@playwright/test';

test.describe('Experiment 01 (Torsional Pendulum) end-to-end flow', () => {
  test('adjusts parameter, verifies 3D apparatus labels/draw-calls, takes readings, and saves screenshots', async ({
    page
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/#/experiments/exp-01');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Torsional Pendulum');

    // Manual Discrepancy box from handbook must be visible
    await expect(page.getByLabel('Handbook manual discrepancy notice')).toBeVisible();

    // Wait for lazy 3D scene mount; verify draw-calls budget when WebGL is available or graceful fallback
    const canvas = page.locator('canvas.scene-canvas');
    await expect(canvas).toHaveAttribute('data-engine', /three\.js/, { timeout: 10000 });
    if ((await canvas.getAttribute('data-webgl')) === 'true') {
      const drawCalls = Number(await canvas.getAttribute('data-draw-calls'));
      expect(drawCalls).toBeGreaterThan(0);
      expect(drawCalls).toBeLessThan(350);
    } else {
      await expect(page.locator('.webgl-fallback-note')).toBeVisible();
    }

    // Click an accessible apparatus chip and confirm handbook purpose opens
    await page.getByRole('button', { name: 'Screw Gauge' }).click();
    await expect(page.locator('.part-inspector')).toContainText('Screw Gauge:');

    // Test camera preset & label toggle controls
    await page.getByRole('button', { name: 'Set camera view to Close-up' }).click();
    await page.getByRole('button', { name: 'Set camera view to Reset View' }).click();
    const labelToggle = page.getByRole('button', { name: /Toggle 3D apparatus labels/i });
    await labelToggle.click();
    await expect(labelToggle).toHaveText('Labels: Off');
    await labelToggle.click();
    await expect(labelToggle).toHaveText('Labels: On');

    // Adjust wire length slider and see reading change
    const lenSlider = page.locator('#param-lengthCm');
    await lenSlider.fill('90');
    await lenSlider.dispatchEvent('input');
    await expect(page.locator('#exp01-scene-alt')).toContainText('90 cm');

    // Take a simulated reading and confirm SIMULATED badge is visible
    await page.getByRole('button', { name: 'Take Simulated Reading' }).click();
    await expect(page.locator('[data-provenance="simulated"]').first()).toContainText('SIMULATED');

    // Enter a manual real timing reading and confirm REAL MEASUREMENT badge appears
    await page.locator('#exp01-manual-time').fill('12.30');
    await page.getByRole('button', { name: 'Add Real Timing' }).click();
    await expect(page.locator('[data-provenance="real"]').first()).toContainText(
      'REAL MEASUREMENT'
    );

    // Load handbook 50-trial sample dataset and confirm ILLUSTRATIVE SAMPLE DATA badge
    await page.getByRole('button', { name: 'Load Handbook Sample (50 Trials)' }).click();
    await expect(page.locator('[data-provenance="sample"]').first()).toContainText(
      'ILLUSTRATIVE SAMPLE DATA'
    );

    // Save 1280px desktop screenshot
    await page.screenshot({
      path: 'tests/e2e/screenshots/exp-01-1280.png',
      fullPage: true
    });

    // Save 390px mobile screenshot
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    await page.screenshot({
      path: 'tests/e2e/screenshots/exp-01-390.png',
      fullPage: true
    });
  });
});
