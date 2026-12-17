import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const CORE_ROUTES = [
  { name: 'Home', hash: '/#/' },
  { name: 'Workbench', hash: '/#/workbench' },
  { name: 'Catalog', hash: '/#/experiments' },
  { name: 'Experiment 01', hash: '/#/experiments/exp-01' }
];

const THEMES = ['light', 'dark'] as const;

test.describe('Accessibility (axe-core WCAG 2.2 AA in light and dark themes)', () => {
  for (const route of CORE_ROUTES) {
    for (const theme of THEMES) {
      test(`${route.name} (${theme} theme) has zero serious or critical axe violations`, async ({
        page
      }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto(route.hash);
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
        if (route.name === 'Workbench' || route.name === 'Experiment 01') {
          await expect(page.locator('canvas.scene-canvas')).toHaveAttribute(
            'data-engine',
            /three\.js/,
            {
              timeout: 10000
            }
          );
        }

        await page.evaluate((t) => {
          document.documentElement.setAttribute('data-theme', t);
        }, theme);
        await page.waitForTimeout(250);

        const results = await new AxeBuilder({
          page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]['page']
        }).analyze();
        const severe = results.violations.filter(
          (v) => v.impact === 'serious' || v.impact === 'critical'
        );
        expect(
          severe,
          `Serious/critical violations on ${route.name} (${theme}): ${JSON.stringify(severe, null, 2)}`
        ).toEqual([]);
      });
    }
  }
});
