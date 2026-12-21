// Stage 3: Open note 25 and D45 (the selected nav tab stays visible, docs/STAGE3_SPEC.md §11, §13.2) and the owner panel (§10).
import { test, expect } from '@playwright/test';
import { openApp, model, jsonStorage } from './lib/i18n.js';
import { assertClickedNavVisible, selectedNavOverflow, NAV_VISIBILITY_OVERFLOW_PX } from './lib/layout.js';

const NOW = new Date('2026-11-24T10:00:00+09:00').getTime();
const LOCALES = { ja: 'ja-JP', en: 'en-US', ko: 'ko-KR' };
const VIEWS = ['cards', 'rules', 'ff', 'read', 'glyph'];

// The worst-case header of §2.7: Together with 5-digit totals ("Mastered 10,820/10,820").
function worstCaseStorage() {
  const record = [Math.round((NOW + 40 * 86400000) / 60000), 40, 5, 2, 5, 0, 0, Math.round((NOW - 86400000) / 60000)];
  const cards = (ids) => Object.fromEntries(ids.map((id) => [`${id}:r`, record]));
  return jsonStorage({ kb_target: 'both', kb_fsrs_zh: cards(model.SRS_ORDER.zh), kb_fsrs_vi: cards(model.SRS_ORDER.vi), kb_srs_meta: { v: 1, migratedFrom: 'kb_srs' }, kb_srs: {} });
}

const clickTab = (page, view) => page.evaluate((view) => document.querySelector(`#nav button[data-v="${view}"]`).click(), view);

for (const [code, locale] of Object.entries(LOCALES)) for (const width of [1280, 390]) {
  test(`Note 25 / D45: every tab stays visible at ${width} px in ${code} (worst-case header), on first load and after clicks`, async ({ browser }) => {
    test.skip(code !== 'ja', 'D71: Japanese-only UI');
    const app = await openApp(browser, { code, locale, viewport: { width, height: 800 }, storage: worstCaseStorage() });
    const { page } = app;
    try {
      await assertClickedNavVisible(page, `${code} first load`);
      for (const view of [...VIEWS, 'cards']) {
        await clickTab(page, view);
        await assertClickedNavVisible(page, `${code} ${width} ${view}`);
      }
    } finally { await app.close(); }
  });
}

test('Note 25 / D45: ja 1280 with Glyphs selected scrolls #nav only, not the window', async ({ browser }) => {
  const app = await openApp(browser, { code: 'ja', locale: 'ja-JP', viewport: { width: 1280, height: 800 }, storage: worstCaseStorage() });
  const { page } = app;
  try {
    const before = await page.evaluate(() => [scrollX, scrollY]);
    await clickTab(page, 'glyph');
    const nav = await page.evaluate(() => { const n = document.querySelector('#nav'); return { scrollLeft: n.scrollLeft, over: n.scrollWidth > n.clientWidth }; });
    if (nav.over) expect(nav.scrollLeft, 'the overflowing nav scrolled to the selected tab').toBeGreaterThan(0);
    expect(await page.evaluate(() => [scrollX, scrollY]), 'window scroll unchanged').toEqual(before);
    await assertClickedNavVisible(page, 'ja 1280 glyph');
  } finally { await app.close(); }
});

for (const [code, locale] of Object.entries(LOCALES)) {
  test(`Note 25: the Note 24 sequence at 390 px in ${code} keeps the selected tab visible after the count changes`, async ({ browser }) => {
    test.skip(code !== 'ja', 'D71: Japanese-only UI');
    const app = await openApp(browser, { code, locale, viewport: { width: 390, height: 844 } });
    const { page } = app;
    try {
      await clickTab(page, 'glyph');
      await page.locator('#gmode button[data-g="quiz"]').click();
      for (let level = 1; level <= 7; level += 1) {
        await page.locator(`#gfilter button[data-p="level-${level}"]`).click();
        await assertClickedNavVisible(page, `${code} level ${level}`);
      }
      await page.locator('#gfilter button[data-p="all"]').click();
      await assertClickedNavVisible(page, `${code} All`);
      await page.locator('#gmode button[data-g="list"]').click();
      await page.locator('#gmode button[data-g="quiz"]').click();
      await assertClickedNavVisible(page, `${code} list/quiz`);
    } finally { await app.close(); }
  });
}

test('Note 25 / D45: Glyphs selected at 1280, resized to 390 and back: the tab stays visible', async ({ browser }) => {
  const app = await openApp(browser, { code: 'ja', locale: 'ja-JP', viewport: { width: 1280, height: 800 }, storage: worstCaseStorage() });
  const { page } = app;
  try {
    await clickTab(page, 'glyph');
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await expect.poll(async () => Math.max(...Object.values(await selectedNavOverflow(page))), { message: `after resize to ${width}` }).toBeLessThanOrEqual(NAV_VISIBILITY_OVERFLOW_PX);
    }
  } finally { await app.close(); }
});

test('owner panel: only at #owner, English, retention saved, lookup and export', async ({ browser }) => {
  const plain = await openApp(browser);
  try {
    await expect(plain.page.locator('#owner-panel'), 'no panel without #owner').toHaveCount(0);
    expect(await plain.page.evaluate(() => document.body.innerHTML.includes('Owner panel')), 'no owner string in the learner UI').toBe(false);
  } finally { await plain.close(); }
  const app = await openApp(browser, { query: '#owner' });
  const { page } = app;
  try {
    const panel = page.locator('#owner-panel');
    await expect(panel).toBeVisible();
    await expect(panel).toContainText('ts-fsrs');
    await expect(panel).toContainText('Listening setting (read-only');
    await expect(panel).toContainText('Last studied');
    await page.locator('#owner-retention').fill('0.85');
    await page.locator('#owner-retention').dispatchEvent('change');
    expect((await page.evaluate(() => JSON.parse(localStorage.getItem('kb_srs_cfg')))).retention).toBe(0.85);
    await page.locator('#owner-retention').fill('1.5');
    await page.locator('#owner-retention').dispatchEvent('change');
    expect((await page.evaluate(() => JSON.parse(localStorage.getItem('kb_srs_cfg')))).retention, 'out of range is refused').toBe(0.85);
    const word = model.WORDS.find((w) => w.v).j;
    await page.locator('#owner-word').fill(word);
    await page.locator('#owner-lang').selectOption('vi');
    await page.locator('#owner-find').click();
    await expect(page.locator('#owner-card')).not.toBeEmpty();
    const download = page.waitForEvent('download');
    await page.locator('#owner-export').click();
    expect((await download).suggestedFilename()).toBe('kb-review-log.json');
  } finally { await app.close(); }
});
