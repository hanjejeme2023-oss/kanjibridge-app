import { test, expect } from '@playwright/test';
import { openApp, nav } from './lib/i18n.js';

// D127: on a phone the explanation of a tapped word is in view at once, above the tabs, and never on top of the word.
const box = (page) => page.evaluate(() => {
  const rect = (selector) => { const { top, bottom } = document.querySelector(selector).getBoundingClientRect(); return { top, bottom }; };
  return { sheet: rect('#tokdetail .sheet'), tabs: rect('#nav'), word: rect('.tok.sel .s'), header: rect('header') };
});

for (const viewport of [{ width: 390, height: 664 }, { width: 320, height: 568 }]) {
  test(`reading: the explanation is in view on a phone of ${viewport.width}x${viewport.height}`, async ({ browser }) => {
    const app = await openApp(browser, { viewport });
    try {
      const { page } = app;
      await nav(page, 'read');
      const words = page.locator('.tok.sino .s'), count = await words.count();
      for (const index of [0, count - 1]) {
        // The word sits just above the tabs, where the explanation is going to appear.
        await words.nth(index).evaluate((element) => window.scrollBy(0, element.getBoundingClientRect().bottom - document.querySelector('#nav').getBoundingClientRect().top + 12));
        await words.nth(index).click();
        await expect(page.locator('#tokdetail .sheet')).toBeVisible();
        const { sheet, tabs, word, header } = await box(page);
        expect(sheet.bottom, 'above the tabs').toBeLessThanOrEqual(tabs.top);
        expect(word.bottom, 'word not covered by the explanation').toBeLessThanOrEqual(sheet.top);
        expect(word.top, 'word not under the header').toBeGreaterThanOrEqual(header.bottom);
        const marks = await page.evaluate(() => localStorage.getItem('kb_unknown'));
        await page.locator('#tokclose').click();
        await expect(page.locator('#tokdetail .sheet')).toHaveCount(0);
        await expect(words.nth(index)).toBeFocused();
        expect(await page.evaluate(() => localStorage.getItem('kb_unknown')), 'closing changes no record').toBe(marks);
      }
    } finally { await app.close(); }
  });
}

test('reading: the computer layout keeps the explanation under the text, without a close button', async ({ browser }) => {
  const app = await openApp(browser);
  try {
    await nav(app.page, 'read');
    await app.page.locator('.tok.sino .s').first().click();
    await expect(app.page.locator('#tokclose')).toBeHidden();
    expect(await app.page.locator('#tokdetail').evaluate((element) => getComputedStyle(element).position)).toBe('static');
  } finally { await app.close(); }
});
