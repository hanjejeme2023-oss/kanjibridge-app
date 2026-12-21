import { mkdirSync } from 'node:fs';
import { test as base } from '@playwright/test';
import { openApp, prepareState, quiet, views } from './lib/i18n.js';

const directory = 'test-results/stage2-shots';

// Keep the live-font captures in a browser lifecycle separate from the app tests.
const test = base.extend({
  reviewBrowser: [async ({ launchOptions, playwright }, use) => {
    const browser = await playwright.chromium.launch(launchOptions);
    try {
      await use(browser);
    } finally {
      await browser.close();
    }
  }, { scope: 'worker' }],
});

for (const code of ['ja', 'en', 'ko']) for (const width of [1280, 390]) {
  test('review screenshots for ' + code + ' at ' + width, async ({ reviewBrowser }, testInfo) => {
    test.skip(code !== 'ja', 'D71: Japanese-only UI');
    const viewport = { width, height: width === 1280 ? 800 : 844 };
    const app = await openApp(reviewBrowser, { code, viewport, network: true });
    const { page } = app;
    mkdirSync(directory, { recursive: true });
    async function capture(state) {
      await page.evaluate(() => document.fonts.ready);
      await quiet(page);
      await page.mouse.move(0, 0);
      const name = [code, width, state].join('-') + '.png';
      const path = directory + '/' + name;
      await page.screenshot({ path, animations: 'disabled', caret: 'hide' });
      await testInfo.attach(name, { path, contentType: 'image/png' });
    }
    try {
      await capture('cards');
      await prepareState(page, 'cards-back');
      await page.evaluate(() => window.scrollTo(0, 0));
      await capture('cards-back');
      for (const view of views.slice(1)) {
        await page.locator('#nav [data-v="' + view + '"]').click();
        await page.evaluate(() => window.scrollTo(0, 0));
        await capture(view);
      }
      await page.locator('#nav [data-v="cards"]').click();
      await prepareState(page, 'about');
      await page.locator('#aboutpanel').scrollIntoViewIfNeeded();
      await capture('about');
    } finally {
      await app.close();
    }
  });
}
