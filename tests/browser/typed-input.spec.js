// D121: what the learner has typed is never judged, moved or lost by something else.
import { test, expect } from '@playwright/test';
import { openApp, nav, model, jsonStorage } from './lib/i18n.js';
import { fakeServer } from '../unit/sync/helpers.js';
import { openSyncApp } from './lib/sync.js';
test.setTimeout(60000);

async function pairs(page) {
  await nav(page, 'rules');
  await page.locator('#pairsmode button[data-p="pairs"]').click();
  await page.locator('#pairsdir button[data-d="zh-vi"]').click();
}
test('changing the direction clears the typed text', async ({ browser }) => {
  const app = await openApp(browser), { page } = app;
  try {
    await pairs(page);
    await page.locator('#pguess').fill('quoc gia');
    await page.locator('#pairsdir button[data-d="vi-zh"]').click();
    await expect(page.locator('#pairsbox .stage')).toHaveAttribute('data-dir', 'vi-zh');
    await expect(page.locator('#pguess')).toHaveValue('', { timeout: 2000 });
  } finally { await app.close(); }
});
test('IME: Enter that ends a composition does not show the answer', async ({ browser }) => {
  const app = await openApp(browser), { page } = app;
  try {
    await page.locator('#gvi').focus();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.imeSetComposition', { text: 'hoc', selectionStart: 3, selectionEnd: 3 });
    await page.evaluate(() => document.querySelector('#gvi').addEventListener('keydown', (e) => { window.__c = e.isComposing; }, true));
    await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 229 });
    await expect(page.locator('#cardbox .reveal')).toHaveCount(0);
  } finally { await app.close(); }
});
test('wrong-only glyph test: a right answer keeps focus on the test', async ({ browser }) => {
  const gs = model.GLYPHS.filter((g) => g[10]?.length && g[11]?.length).slice(0, 3);
  const app = await openApp(browser, { storage: jsonStorage({ kb_sm2_version: 1, kb_glyphquiz: Object.fromEntries(gs.map((g) => [g[7], { zh: 0, vi: 0 }])) }) }), { page } = app;
  try {
    await nav(page, 'glyph');
    await page.locator('#gmode [data-g="quiz"]').click();
    await page.locator('#gfilter [data-p="wrong"]').click();
    const cell = (g, l) => page.locator(`input[data-test-cell="${g[7]}:${l}"]`);
    await cell(gs[0], 'zh').click();
    await page.keyboard.type(gs[0][10][0]);
    await page.keyboard.press('Tab');
    await page.keyboard.type('abc');
    await expect(cell(gs[0], 'vi')).toHaveValue('abc', { timeout: 2000 });
  } finally { await app.close(); }
});
for (const own of [false, true]) test(`half-typed table answer survives a sync, own=${own}`, async ({ browser }) => {
  const server = fakeServer(), a = await openSyncApp(browser, server, { width: 1280 }), b = own ? null : await openSyncApp(browser, server, { width: 1280 });
  try {
    await a.page.locator('#nav [data-v="glyph"]').click();
    await a.page.locator('#gmode [data-g="quiz"]').click();
    const g = model.GLYPHS.find((x) => x[10]?.length && x[11]?.length);
    const zh = a.page.locator(`input[data-test-cell="${g[7]}:zh"]`), vi = a.page.locator(`input[data-test-cell="${g[7]}:vi"]`);
    if (own) { await vi.fill(g[11][0]); await vi.press('Enter'); }
    await zh.click(); await a.page.keyboard.type('a');
    if (b) { await b.page.locator('#autoplay').click(); await b.sync(); }
    await a.sync();
    const got = { value: await zh.inputValue(), focused: await zh.evaluate((e) => document.activeElement === e), stored: (await a.value('kb_glyphquiz'))?.[g[7]] ?? null };
    expect(got).toEqual({ value: 'a', focused: true, stored: own ? { vi: 1 } : null });
  } finally { await a.close(); if (b) await b.close(); }
});

test('two tabs of one browser keep each other\'s reviews', async ({ browser }) => {
  const app = await openApp(browser), one = app.page;
  try {
    const two = await one.context().newPage();
    await two.goto(one.url());
    const rate = async (page) => { await page.bringToFront(); const id = await page.locator('#cardbox .stage').getAttribute('data-card');
      await page.locator('#flip').click(); await page.locator('[data-r="3"]').click(); return id; };
    const done = [];
    for (const page of [two, two, one, two, one]) { done.push(await rate(page)); await page.waitForTimeout(200); }
    const stored = await one.evaluate(() => ({ cards: Object.keys(JSON.parse(localStorage.kb_fsrs_vi)),
      logs: Object.keys(localStorage).filter((k) => /^kb_revlog_/.test(k)).flatMap((k) => JSON.parse(localStorage[k])).map((row) => JSON.parse(localStorage.kb_revkeys)[row[1]]) }));
    expect(stored.logs.sort()).toEqual(done.slice().sort());
    for (const key of done) expect(stored.cards).toContain(key.replace(':vi', ''));
  } finally { await app.close(); }
});
