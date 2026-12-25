// D125: the notice for study records that the browser refused to save.
import { test, expect } from '@playwright/test';
import { openApp } from './lib/i18n.js';

const breakStorage = (page) => page.evaluate(() => {
  const set = Storage.prototype.setItem;
  window.__full = true;
  Storage.prototype.setItem = function (key, value) {
    if (window.__full) throw new DOMException('full', 'QuotaExceededError');
    return set.call(this, key, value);
  };
});
const answer = async (page) => {
  const card = await page.locator('#cardbox .stage').getAttribute('data-card');
  await page.locator('#flip').click();
  await page.locator('#cardbox .rate button').nth(2).click();
  return card;
};
const saved = (page) => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('kb_fsrs_vi') || '{}')));
const id = (card) => card.replace(':vi:', ':');

for (const width of [1280, 390]) test(`full storage at ${width}px: the notice stays, the answers are saved later, then it goes`, async ({ browser }) => {
  const app = await openApp(browser, { viewport: { width, height: width < 800 ? 780 : 800 } }), { page } = app;
  try {
    await expect(page.locator('#unsaved')).toHaveCount(0);
    await breakStorage(page);
    const cards = [await answer(page), await answer(page)];
    expect(cards[1], 'the next card comes').not.toBe(cards[0]);
    await expect(page.locator('#unsaved [role="alert"]')).toContainText('保存できませんでした');
    expect(await saved(page)).toEqual([]);
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await expect(page.locator('#unsaved')).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('#unsaved button').click();
    await expect(page.locator('#unsaved [role="alert"]')).toContainText('まだ保存できません');
    await page.evaluate(() => { window.__full = false; });
    await page.locator('#unsaved button').click();
    await expect(page.locator('#unsaved')).toHaveCount(0);
    await expect(page.locator('#toast')).toHaveText('記録を保存しました。');
    expect(await saved(page)).toEqual(expect.arrayContaining(cards.map(id)));
  } finally { await app.close(); }
});
