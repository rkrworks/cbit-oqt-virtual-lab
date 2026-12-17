import { expect, test } from '@playwright/test';

test.describe('Smoke, Navigation, Deep Links & Light/Dark Screenshots', () => {
  test('clicks every sidebar, header, and footer link at 1280px and mobile nav at 390px with zero 404s', async ({
    page
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/#/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Optics & Quantum Technology Virtual Lab'
    );

    // Click every link in header, sidebar, and footer
    const navLinks = page.locator('.lab-header a[href], #lab-sidebar a[href], .lab-footer a[href]');
    const count = await navLinks.count();
    expect(count).toBeGreaterThanOrEqual(18);

    for (let i = 0; i < count; i += 1) {
      const link = navLinks.nth(i);
      const href = (await link.getAttribute('href')) ?? '';
      expect(href).not.toContain('?lab=');
      await link.click();
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const h1Text = (
        (await page.getByRole('heading', { level: 1 }).textContent()) ?? ''
      ).toLowerCase();
      expect(h1Text, `Broken nav link ${href}`).not.toContain('404');
      expect(h1Text, `Broken nav link ${href}`).not.toContain('not found');
    }

    // Mobile 390px bottom tab bar check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/');
    const mobileLinks = page.locator('.mobile-tabbar a[href]');
    const mCount = await mobileLinks.count();
    expect(mCount).toBe(3);
    for (let i = 0; i < mCount; i += 1) {
      await mobileLinks.nth(i).click();
      const h1Text = (
        (await page.getByRole('heading', { level: 1 }).textContent()) ?? ''
      ).toLowerCase();
      expect(h1Text).not.toContain('404');
      expect(h1Text).not.toContain('not found');
    }

    // Friendly 404 page has working Home and Workbench links
    await page.goto('/#/non-existent-route');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('404');
    await expect(page.locator('#main-content a[href="#/"]')).toBeVisible();
    await expect(page.locator('#main-content a[href="#/workbench"]')).toBeVisible();
  });

  test('deep links ?lab=exp-05 (with and without existing hash) and #/workbench work on fresh load', async ({
    page
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });

    // ?lab=exp-05 fresh load
    await page.goto('/?lab=exp-05');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Diffraction Grating');
    await expect(page.locator('[data-provenance="simulated"]').first()).toBeVisible();

    // ?lab=exp-05 when a hash is ALREADY present (M4)
    await page.goto('/?lab=exp-05#/experiments');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Diffraction Grating');

    // #/workbench fresh load (H1)
    await page.goto('/#/workbench');
    await expect(page.getByRole('heading', { level: 1 }).first()).toContainText('3D Lab Workbench');
    await expect(page.locator('.workbench-setup-btn')).toHaveCount(15);
    await expect(page.locator('[data-provenance="simulated"]').first()).toBeVisible();

    // Switch setup inside workbench to Exp 03
    await page.locator('.workbench-setup-btn[data-exp-id="exp-03"]').click();
    await expect(page.locator('.workbench-stage h2').first()).toContainText(/laser/i);
  });

  test('captures light & dark screenshots for home, workbench, and exp-01 at 1280px and 390px', async ({
    page
  }) => {
    const targets: readonly { readonly name: string; readonly url: string }[] = [
      { name: 'home', url: '/#/' },
      { name: 'workbench', url: '/#/workbench' },
      { name: 'exp-01', url: '/#/experiments/exp-01' }
    ];
    const viewports: readonly {
      readonly label: string;
      readonly width: number;
      readonly height: number;
    }[] = [
      { label: '1280', width: 1280, height: 900 },
      { label: '390', width: 390, height: 844 }
    ];
    const themes = ['light', 'dark'] as const;

    for (const target of targets) {
      for (const vp of viewports) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(target.url);
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
        if (target.name !== 'home') {
          await expect(page.locator('canvas.scene-canvas')).toHaveAttribute(
            'data-engine',
            /three\.js/,
            {
              timeout: 10000
            }
          );
        }
        for (const theme of themes) {
          await page.evaluate((t) => {
            document.documentElement.setAttribute('data-theme', t);
            const btn = document.getElementById('theme-toggle-btn');
            if (btn) btn.textContent = `Theme: ${t}`;
          }, theme);
          await page.waitForTimeout(220);
          await page.screenshot({
            path: `tests/e2e/screenshots/${target.name}-${vp.label}-${theme}.png`,
            fullPage: true
          });
        }
      }
    }
  });
});
