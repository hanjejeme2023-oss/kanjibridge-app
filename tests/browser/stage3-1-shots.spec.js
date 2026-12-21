// Stage 3.1 review screenshots (docs/STAGE3_1_SPEC.md §11 item 8): the undo button, the card after ↶, Sound pairs front, back and end;
// en/ja/ko at 390 and 1280 px, saved under test-results/stage3-1-shots/ and attached to the report. The owner reviews them on the preview.
import { mkdirSync } from 'node:fs';
import { expect, test as base } from '@playwright/test';
import { openApp, nav, quiet } from './lib/i18n.js';

const directory = 'test-results/stage3-1-shots';
const LOCALES = { ja: 'ja-JP', en: 'en-US', ko: 'ko-KR' };

// Keep the live-font captures in a browser lifecycle separate from the app tests.
const test = base.extend({
  reviewBrowser: [async ({ launchOptions, playwright }, use) => {
    const browser = await playwright.chromium.launch(launchOptions);
    try { await use(browser); } finally { await browser.close(); }
  }, { scope: 'worker' }],
});

for (const code of Object.keys(LOCALES)) for (const width of [1280, 390]) {
  test(`stage 3.1 review screenshots for ${code} at ${width}`, async ({ reviewBrowser }, testInfo) => {
    test.skip(code !== 'ja', 'D71: Japanese-only UI');
    const viewport = { width, height: width === 1280 ? 800 : 844 };
    mkdirSync(directory, { recursive: true });
    const app = await openApp(reviewBrowser, { code, locale: LOCALES[code], viewport, network: true });
    const { page } = app;
    const capture = async (state, parts = []) => {
      await page.evaluate(() => document.fonts.ready);
      await quiet(page);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.mouse.move(0, 0);
      const name = `${code}-${width}-${state}.png`;
      const path = `${directory}/${name}`;
      const png = await page.screenshot({ path, animations: 'disabled', caret: 'hide', fullPage: true });
      const scale = await page.evaluate(() => devicePixelRatio);
      for (const part of parts) {
        const box = await page.locator(part).last().boundingBox();
        expect(box, `${name}: ${part} is shown`).not.toBeNull();
        expect(box.y + box.height, `${name}: ${part} is in the picture`).toBeLessThanOrEqual(png.readUInt32BE(20) / scale);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: no horizontal overflow`).toBe(true);
      await testInfo.attach(name, { path, contentType: 'image/png' });
    };
    try {
      // Undo: the button is greyed at the start, active after a grade, and the card shows its answer side with the tag after ↶.
      await capture('undo-greyed', ['#undo-cards']);
      await page.locator('#flip').click();
      await page.keyboard.press('3');
      await expect(page.locator('#undo-cards')).toBeEnabled();
      await capture('undo-active', ['#undo-cards']);
      await page.locator('#undo-cards').click();
      await expect(page.locator('#cardbox .reveal')).toBeVisible();
      await capture('after-undo', ['#cardbox .rate button', '#undo-cards']);

      // Sound pairs.
      await nav(page, 'rules');
      await page.locator('#pairsmode button[data-p="pairs"]').click();
      await expect(page.locator('#pairsbox .stage')).toBeVisible();
      await page.locator('#pairsdir button[data-d="vi-zh"]').click();
      await capture('pairs-front', ['#pflip']);
      await page.locator('#pguess').fill('zzz');
      await page.locator('#pguess').press('Enter');
      await expect(page.locator('#pairsbox .reveal')).toBeVisible();
      await capture('pairs-back', ['#pairsbox .rate button', '#pairsbox .reveal .meta, #pairsbox .rate']);
      for (let i = 0; i < 40 && !(await page.locator('#pairsbox .done').count()); i++) {
        if (await page.locator('#pairsbox .reveal').count() === 0) await page.locator('#pflip').click();
        await page.locator('#pairsbox [data-pr="good"]').click();
      }
      await expect(page.locator('#pairsbox .done')).toBeVisible();
      await capture('pairs-end', ['#pnext']);
    } finally { await app.close(); }
  });
}
