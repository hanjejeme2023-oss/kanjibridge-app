// Stage 3 review screenshots (docs/STAGE3_SPEC.md §13.4): en/ja/ko at 390 and 1280 px, saved under
// test-results/stage3-shots/ and attached to the report. The owner reviews them at the gate.
import { mkdirSync } from 'node:fs';
import { expect, test as base } from '@playwright/test';
import { openApp, model, jsonStorage, quiet } from './lib/i18n.js';

const directory = 'test-results/stage3-shots';
const NOW = new Date('2026-11-24T10:00:00+09:00').getTime();
const LOCALES = { ja: 'ja-JP', en: 'en-US', ko: 'ko-KR' };

// Keep the live-font captures in a browser lifecycle separate from the app tests.
const test = base.extend({
  reviewBrowser: [async ({ launchOptions, playwright }, use) => {
    const browser = await playwright.chromium.launch(launchOptions);
    try { await use(browser); } finally { await browser.close(); }
  }, { scope: 'worker' }],
});

const minutes = (ms) => Math.round(ms / 60000);
const listenWord = model.SRS_ORDER.vi[300];
const doneCards = model.SRS_ORDER.vi.slice(0, 3);

const storages = {
  fresh: {},
  listening: jsonStorage({ kb_sm2_version: 1, kb_fsrs_vi: { [`${listenWord}:l`]: [minutes(NOW - 86400000), 10, 2500, 2, 3, 0, 0, minutes(NOW - 11 * 86400000)] } }),
  doneWarning: jsonStorage({ kb_sm2_version: 1,
    kb_srs_cfg: { v: 1, newPerDay: { main: { vi: 0 } } },
    kb_srs_day: { day: '2026-11-24', zh: { new: [], extra: 0, skipped: [] }, vi: { new: model.SRS_ORDER.vi.slice(0, 25), extra: 25, skipped: [] }, ff: { batches: 0, items: [] } },
    kb_fsrs_vi: Object.fromEntries(model.SRS_ORDER.vi.slice(0, 25).map((id) => [`${id}:r`, [minutes(NOW + 5 * 86400000), 12, 2500, 2, 3, 0, 0, minutes(NOW - 3600000)]])),
  }),
  done: jsonStorage({ kb_sm2_version: 1,
    kb_srs_cfg: { v: 1, newPerDay: { main: { vi: 0 } } },
    kb_fsrs_vi: Object.fromEntries(doneCards.map((id) => [`${id}:r`, [minutes(NOW + 5 * 86400000), 12, 2500, 2, 3, 0, 0, minutes(NOW - 3600000)]])),
  }),
};

for (const code of Object.keys(LOCALES)) for (const width of [1280, 390]) {
  test(`stage 3 review screenshots for ${code} at ${width}`, async ({ reviewBrowser }, testInfo) => {
    test.skip(code !== 'ja', 'D71: Japanese-only UI');
    const viewport = { width, height: width === 1280 ? 800 : 844 };
    mkdirSync(directory, { recursive: true });
    const run = async (storage, body) => {
      const app = await openApp(reviewBrowser, { code, locale: LOCALES[code], viewport, network: true, storage });
      const { page } = app;
      // The whole page is in the picture (G3-F8), so `parts` must be inside it, not only in the DOM.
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
        await testInfo.attach(name, { path, contentType: 'image/png' });
      };
      try { await body(page, capture); } finally { await app.close(); }
    };

    await run(storages.fresh, async (page, capture) => {
      await capture('card-front');
      await page.locator('#gvi').fill('zzz');
      await page.locator('#gvi').press('Enter');
      await capture('card-back-hard-note', ['#cardbox .rate button', '#cardbox .rate + *']);
      await page.locator('#target button[data-t="both"]').click();
      await capture('settings-together');
      await page.locator('#target button[data-t="vi"]').click();
      await page.locator('[data-srs-act="skip"]').click();
      await page.locator('[data-srs-act="skip"]').click();
      await page.locator('[data-srs-act="known"]').click();
      if (await page.locator('#toolbar-more').isVisible()) await page.locator('#toolbar-more').click(); // D119: folded on a phone
      await page.locator('#srslink').click();
      await capture('already-known-and-skipped');
    });

    await run(storages.listening, async (page, capture) => {
      await capture('listening-front');
      await page.keyboard.press('Enter');
      await capture('listening-back', ['#cardbox .rate button']);
    });

    await run(storages.done, async (page, capture) => { await capture('done'); });
    await run(storages.doneWarning, async (page, capture) => { await capture('done-warning'); });

    await run(storages.done, async (page, capture) => {
      await page.locator('[data-srs-act="practice"]').click();
      await capture('practice');
    });

    await run(storages.fresh, async (page, capture) => {
      await page.locator('#nav button[data-v="ff"]').click();
      await page.locator('#ffmode button[data-m="cards"]').click();
      await capture('ff-learn-start');
      await page.locator('#ffstart').click();
      await page.keyboard.press('Enter');
      await capture('ff-learn-card-back');
      await page.keyboard.press('3');
      for (let i = 1; i < 10; i++) { await page.keyboard.press('Enter'); await page.keyboard.press('4'); }
      await capture('ff-learn-batch-done');
    });
  });
}
