import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const STATIC_ROUTES = [
  { name: 'Home page', hash: '/#/' },
  { name: 'Experiment list', hash: '/#/experiments' }
];

test.describe('Accessibility (axe-core)', () => {
  for (const r of STATIC_ROUTES) {
    test(`${r.name} has zero serious or critical axe violations`, async ({ page }) => {
      await page.goto(r.hash);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      const results = await new AxeBuilder({
        page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]['page']
      }).analyze();
      const severe = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical'
      );
      expect(
        severe,
        `Serious/critical violations on ${r.name}: ${JSON.stringify(severe, null, 2)}`
      ).toEqual([]);
    });
  }

  for (let n = 1; n <= 15; n++) {
    const id = `exp-${String(n).padStart(2, '0')}`;
    test(`${id} has zero serious or critical axe violations`, async ({ page }) => {
      await page.goto(`/#/experiments/${id}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.locator('canvas.scene-canvas')).toBeVisible({ timeout: 10000 });

      const results = await new AxeBuilder({
        page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]['page']
      }).analyze();
      const severe = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical'
      );
      expect(
        severe,
        `Serious/critical violations on ${id}: ${JSON.stringify(severe, null, 2)}`
      ).toEqual([]);
    });
  }
});
