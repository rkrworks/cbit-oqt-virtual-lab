import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

interface JsonCatalog {
  readonly experiments: ReadonlyArray<{
    readonly id: string;
    readonly number: number;
    readonly title: string;
    readonly apparatus: ReadonlyArray<{ readonly name: string }>;
  }>;
}

const catalog = JSON.parse(
  readFileSync(new URL('../../data/experiments.json', import.meta.url), 'utf8')
) as JsonCatalog;

test.describe('All 15 Experiments E2E Verification & Screenshots', () => {
  for (const exp of catalog.experiments) {
    test(`${exp.id} (${exp.title}): 3D apparatus, controls, readings, plot, exports & screenshots`, async ({
      page
    }) => {
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      const failedRequests: string[] = [];

      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });
      page.on('pageerror', (err) => {
        pageErrors.push(String(err));
      });
      page.on('requestfailed', (req) => {
        failedRequests.push(`${req.url()} (${req.failure()?.errorText ?? 'failed'})`);
      });

      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(`/#/experiments/${exp.id}`);
      await expect(page.getByRole('heading', { level: 1 })).toContainText(exp.title);

      // Lazy 3D apparatus mount + draw-calls budget when WebGL is available
      const canvas = page.locator('canvas.scene-canvas');
      await expect(canvas).toHaveAttribute('data-engine', /three\.js/, { timeout: 10000 });
      const webglActive = (await canvas.getAttribute('data-webgl')) === 'true';
      const drawCalls = Number((await canvas.getAttribute('data-draw-calls')) ?? '0');
      if (webglActive) {
        expect(drawCalls).toBeGreaterThan(0);
        expect(drawCalls).toBeLessThan(350);
      } else {
        await expect(page.locator('.webgl-fallback-note')).toBeVisible();
      }

      // Computational disclosure on Experiment 15
      if (exp.id === 'exp-15') {
        await expect(
          page.getByText('COMPUTATIONAL MODEL (NON-PHYSICAL)', { exact: true })
        ).toBeVisible();
      }

      // Apparatus chips match JSON count; clicking first opens handbook purpose
      const chips = page.locator('.part-chips button');
      await expect(chips).toHaveCount(exp.apparatus.length);
      await chips.first().click();
      await expect(page.locator('.part-inspector')).toContainText(exp.apparatus[0]?.name ?? '');
      console.log(`[e2e] ${exp.id}: drawCalls=${drawCalls}, apparatus=${exp.apparatus.length}`);

      // Adjust first parameter slider and verify live description or readings update
      const altEl = page.locator(`#${exp.id === 'exp-01' ? 'exp01' : exp.id}-scene-alt`);
      const beforeAlt = await altEl.textContent();
      const firstSlider = page.locator('input[type="range"]').first();
      const minVal = Number((await firstSlider.getAttribute('min')) ?? '0');
      const maxVal = Number((await firstSlider.getAttribute('max')) ?? '1');
      const curVal = Number(await firstSlider.inputValue());
      const nextVal = Math.abs(curVal - minVal) > Math.abs(maxVal - curVal) ? minVal : maxVal;
      await firstSlider.fill(String(nextVal));
      await firstSlider.dispatchEvent('input');
      const afterAlt = await altEl.textContent();
      expect(afterAlt).not.toEqual(beforeAlt);

      // Take a simulated reading -> SIMULATED provenance badge visible
      const simBtn =
        exp.id === 'exp-01'
          ? page.getByRole('button', { name: 'Take Simulated Reading' })
          : page
              .locator('.exp-lab-grid .btn--primary')
              .filter({ hasNotText: /Add Real/i })
              .first();
      await simBtn.click();
      await expect(page.locator('[data-provenance="simulated"]').first()).toContainText(
        'SIMULATED'
      );

      // Load handbook sample / solver output -> ILLUSTRATIVE SAMPLE DATA badge + SVG plot
      const sampleBtn = page
        .locator('button')
        .filter({ hasText: /Load Handbook|Solve First 5 Eigenstates/i })
        .first();
      await sampleBtn.click();
      await expect(page.locator('[data-provenance="sample"]').first()).toContainText(
        'ILLUSTRATIVE SAMPLE DATA'
      );
      await expect(page.locator('.chart-stub__svg svg[role="img"]')).toBeVisible();

      // Verify CSV and PNG exports trigger clean downloads
      const csvPromise = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Export Readings CSV' }).click();
      const csvDl = await csvPromise;
      expect(csvDl.suggestedFilename()).toContain('.csv');

      const pngPromise = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Export PNG' }).click();
      const pngDl = await pngPromise;
      expect(pngDl.suggestedFilename()).toContain('.png');

      // Save 1280px screenshot (scroll to top first so sticky header is cleanly positioned)
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(80);
      await page.screenshot({
        path: `tests/e2e/screenshots/${exp.id}-1280.png`,
        fullPage: true
      });

      // Resize to 390px mobile width and save mobile screenshot
      await page.setViewportSize({ width: 390, height: 844 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(150);
      await page.screenshot({
        path: `tests/e2e/screenshots/${exp.id}-390.png`,
        fullPage: true
      });

      const unexpectedConsoleErrors = webglActive
        ? consoleErrors
        : consoleErrors.filter((msg) => !/THREE\.WebGLRenderer:.*WebGL context/i.test(msg));
      expect(unexpectedConsoleErrors, `${exp.id} console errors`).toEqual([]);
      expect(pageErrors, `${exp.id} page errors`).toEqual([]);
      expect(failedRequests, `${exp.id} failed requests`).toEqual([]);
    });
  }
});
