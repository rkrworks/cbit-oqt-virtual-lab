import { expect, test } from '@playwright/test';

test.describe('Experiment 01 (Torsional Pendulum) end-to-end flow', () => {
  test('adjusts parameter, takes simulated & real readings, loads sample data, and shows badges', async ({
    page
  }) => {
    await page.goto('/#/experiments/exp-01');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Torsional Pendulum');

    // Manual Discrepancy box from handbook must be visible
    await expect(page.getByLabel('Handbook manual discrepancy notice')).toBeVisible();

    // Adjust wire length slider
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
  });
});
