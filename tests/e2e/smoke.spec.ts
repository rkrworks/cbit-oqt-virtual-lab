import { expect, test } from '@playwright/test';

test.describe('Smoke & Navigation across all 15 experiments + 404', () => {
  test('loads home page, navigates to all 15 experiments, and renders 404 for unknown routes', async ({
    page
  }) => {
    await page.goto('/#/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Optics & Quantum Technology Virtual Lab'
    );

    await page.goto('/#/experiments');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Prescribed Experiments (1–15)'
    );

    // Verify all 15 experiments are listed and navigable
    for (let n = 1; n <= 15; n++) {
      const id = `exp-${String(n).padStart(2, '0')}`;
      await page.goto(`/#/experiments/${id}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      if (n >= 2) {
        await expect(page.getByText('PLANNED', { exact: true }).first()).toBeVisible();
      }
    }

    // 404 route
    await page.goto('/#/non-existent-route');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('404');
  });
});
