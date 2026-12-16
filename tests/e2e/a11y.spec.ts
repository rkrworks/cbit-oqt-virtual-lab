import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const ROUTES = [
  { name: 'Home page', hash: '/#/' },
  { name: 'Experiment list', hash: '/#/experiments' },
  { name: 'Experiment 01 (Torsional Pendulum)', hash: '/#/experiments/exp-01' }
];

test.describe('Accessibility (axe-core)', () => {
  for (const r of ROUTES) {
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
});
