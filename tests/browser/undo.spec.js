// Stage 3.1 undo (docs/STAGE3_1_SPEC.md §9.2, D55, D59–D62): the Cards tab, False friends Learn, the keyboard and the layout.
// Fixed clock (2026-11-24 10:00 JST), seeded storage, stubbed voices, as cards.spec.js.
import { test, expect } from '@playwright/test';
import { openApp, model, catalogs, jsonStorage } from './lib/i18n.js';

const ja = catalogs.ja, en = catalogs.en, ko = catalogs.ko;
const NOW = new Date('2026-11-24T10:00:00+09:00').getTime();
const DAY = 86400000, MIN = 60000;
const fill = (text, params = {}) => text.replace(/\{(\w+)\}/g, (_, name) => String(params[name]));

const cardKey = (page) => page.locator('#cardbox .stage').getAttribute('data-card');
const stored = (page, key) => page.evaluate((key) => { const v = localStorage.getItem(key); return v === null ? null : JSON.parse(v); }, key);
// Every stored key except D88 device diagnostics, the history itself and kb_revkeys; an empty list or object counts as absent (spec §3.1).
// A card is introduced when it is shown, not graded, so the lists of introduced cards (kb_srs_day zh.new / vi.new) are left out (§4.2 row 6).
const snapshot = (page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort()
  .filter((key) => key !== 'kb_debug_log' && key !== 'kb_srs_undo' && key !== 'kb_revkeys' && localStorage.getItem(key) !== '[]' && localStorage.getItem(key) !== '{}')
  .map((key) => {
    if (key !== 'kb_srs_day') return [key, localStorage.getItem(key)];
    const day = JSON.parse(localStorage.getItem(key));
    day.zh.new = []; day.vi.new = [];
    return [key, JSON.stringify(day)];
  })));
const steps = async (page) => (await stored(page, 'kb_srs_undo'))?.steps ?? [];
const labels = (page) => page.locator('#cardbox .rate small').allTextContents();
const undoButton = (page) => page.locator('#undo-cards');

async function flip(page) {
  await page.locator('#flip').click();
  await expect(page.locator('#cardbox .reveal')).toBeVisible();
}
async function grade(page, key = '3') {
  const before = await cardKey(page);
  await page.keyboard.press(key);
  await expect.poll(async () => (await page.locator('#cardbox .stage').count()) ? cardKey(page) : 'done').not.toBe(before);
}
async function undoClick(page, id = 'undo-cards') { await page.locator(`#${id}`).click(); }
// The tests run on a Mac and on Linux: the platform is set by the test (both in the keyboard test, Windows-like elsewhere).
async function asPlatform(page, platform) {
  await page.context().addInitScript((value) => Object.defineProperty(Navigator.prototype, 'platform', { configurable: true, get: () => value }), platform);
  await page.reload();
  await page.locator('#cardbox .stage, #cardbox .done').waitFor();
}

test('Cards: grade, ↶ → the same card on its answer side, with the same four intervals, and storage as before', async ({ browser }) => {
  const app = await openApp(browser);
  const { page } = app;
  try {
    await asPlatform(page, 'Win32');
    await expect(undoButton(page), 'greyed at the start').toBeDisabled();
    const first = await cardKey(page);
    await flip(page);
    const before = await snapshot(page), iv = await labels(page);
    await grade(page);
    expect(await cardKey(page)).not.toBe(first);
    await expect(undoButton(page)).toBeEnabled();
    const spoken = await page.evaluate(() => window.__speech.length);
    await undoClick(page);
    expect(await cardKey(page), 'the same card').toBe(first);
    await expect(page.locator('#cardbox .reveal'), 'answer side').toBeVisible();
    expect(await labels(page), 'the same four intervals').toEqual(iv);
    await expect(page.locator('#cardbox .stage')).toContainText(ja['common.undone']);
    // N1: the arrow of the tag is the button's own SVG icon, not the ↶ character (missing from some fonts).
    await expect(page.locator('#cardbox .stage span:has(> svg)')).toHaveText(ja['common.undone']);
    await expect(page.locator('#cardbox .stage')).not.toContainText('↶');
    await expect(page.locator('#cardbox .you'), 'no "You:", verdict or "No answer" line').toHaveCount(0);
    await expect(page.locator('#cardbox .reveal'), 'the Hard note is shown (counter below 5)').toContainText(ja['cards.hard_note']);
    expect(await snapshot(page), 'storage equals the state before the grade').toEqual(before);
    expect((await stored(page, 'kb_srs_ui')).hardNote, 'the Hard note is not counted again').toBe(1);
    expect(await page.evaluate(() => window.__speech.length), 'nothing is played automatically').toBe(spoken);
    await expect(undoButton(page), 'nothing left to undo').toBeDisabled();
    // Grade it again: a new record and a new log entry, the tag goes.
    await grade(page, '4');
    await expect(page.locator('#cardbox .stage')).not.toContainText(ja['common.undone']);
  } finally { await app.close(); }
});

test('Cards: several steps back, in reverse order, and ↶ still works after a reload', async ({ browser }) => {
  const app = await openApp(browser);
  const { page } = app;
  try {
    const keys = [];
    const start = await snapshot(page);
    for (let i = 0; i < 3; i += 1) { keys.push(await cardKey(page)); await flip(page); await grade(page, i === 1 ? '1' : '3'); }
    expect(await steps(page)).toHaveLength(3);
    await page.reload();
    await page.locator('#cardbox .stage').waitFor();
    await expect(undoButton(page), 'the history is stored').toBeEnabled();
    for (let i = 2; i >= 0; i -= 1) {
      await undoClick(page);
      expect(await cardKey(page), `step ${i + 1}`).toBe(keys[i]);
    }
    await expect(undoButton(page)).toBeDisabled();
    const after = await snapshot(page);
    // The introduced cards stay introduced (a card is introduced when it is shown, not graded): only kb_srs_day and kb_srs_ui differ.
    for (const key of Object.keys({ ...start, ...after })) if (!['kb_srs_day', 'kb_srs_ui'].includes(key)) expect(after[key], key).toEqual(start[key]);
    expect(await stored(page, 'kb_fsrs_vi') ?? {}).toEqual({});
    expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith('kb_revlog_')))).toEqual([]);
  } finally { await app.close(); }
});

test('Cards: greyed in practice and on the Already-known screen; enabled on the completion screen', async ({ browser }) => {
  const app = await openApp(browser);
  const { page } = app;
  try {
    for (let i = 0; i < 10; i += 1) { await flip(page); await grade(page, '4'); }
    await expect(page.locator('#cardbox .done')).toBeVisible();
    await expect(undoButton(page), 'enabled on the completion screen').toBeEnabled();
    await page.locator('[data-srs-act="practice"]').first().click();
    await expect(page.locator('#cardbox .stage')).toBeVisible();
    await expect(undoButton(page), 'greyed in practice').toBeDisabled();
    await page.locator('[data-srs-act="end-practice"]').click();
    await expect(undoButton(page)).toBeEnabled();
    // ↶ from the completion screen brings the last card back.
    await undoClick(page);
    await expect(page.locator('#cardbox .reveal')).toBeVisible();
    await page.locator('[data-srs-act="known"]').count();
    await grade(page, '4');
    await expect(page.locator('#cardbox .done')).toBeVisible();
  } finally { await app.close(); }
});

// S1 of the gate: the key uses the same check as the button.
test('Cards: Ctrl+Z does nothing in practice and on the Already-known screen, where the button is greyed', async ({ browser }) => {
  const app = await openApp(browser);
  const { page } = app;
  try {
    await asPlatform(page, 'Win32');
    const raw = (p) => p.evaluate(() => localStorage.getItem('kb_srs_undo'));
    // The Already-known / Skip screen: two grades and one Skip are in the history.
    for (let i = 0; i < 2; i += 1) { await flip(page); await grade(page, '4'); }
    await page.locator('[data-srs-act="skip"]').click();
    expect(await steps(page)).toHaveLength(3);
    await page.locator('#srslink').click();
    await expect(undoButton(page)).toBeDisabled();
    await expect(page.locator('[data-srs-act="undo-skip"]')).toBeVisible();
    const listStore = await snapshot(page), listHistory = await raw(page);
    await page.keyboard.press('Control+z');
    await expect(page.locator('[data-srs-act="undo-skip"]'), 'still on the list').toBeVisible();
    expect(await snapshot(page), 'card state and log unchanged').toEqual(listStore);
    expect(await raw(page), 'history unchanged').toBe(listHistory);
    await page.locator('[data-srs-act="back"]').click();
    // Practice mode (from the completion screen).
    while (await page.locator('#cardbox .stage').count()) { await flip(page); await grade(page, '4'); }
    await expect(page.locator('#cardbox .done')).toBeVisible();
    await page.locator('[data-srs-act="practice"]').first().click();
    await expect(page.locator('#cardbox .stage')).toBeVisible();
    await expect(undoButton(page)).toBeDisabled();
    const practiceCard = await cardKey(page), practiceStore = await snapshot(page), practiceHistory = await raw(page);
    await page.keyboard.press('Control+z');
    await expect(page.locator('[data-srs-act="end-practice"]'), 'still in practice').toBeVisible();
    expect(await cardKey(page)).toBe(practiceCard);
    expect(await snapshot(page), 'card state and log unchanged').toEqual(practiceStore);
    expect(await raw(page), 'history unchanged').toBe(practiceHistory);
    // Back on the completion screen the same key works again.
    await page.locator('[data-srs-act="end-practice"]').click();
    await expect(undoButton(page)).toBeEnabled();
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    const before = (await steps(page)).length;
    await page.keyboard.press('Control+z');
    expect((await steps(page)).length).toBe(before - 1);
  } finally { await app.close(); }
});

test('Cards: Already know and Skip today come back on their front; the lists screen greys the button', async ({ browser }) => {
  const app = await openApp(browser);
  const { page } = app;
  try {
    const before = await snapshot(page);
    const first = await cardKey(page);
    await page.locator('[data-srs-act="known"]').click();
    const second = await cardKey(page);
    expect(second).not.toBe(first);
    await page.locator('[data-srs-act="skip"]').click();
    expect(await steps(page)).toHaveLength(2);
    await expect(page.locator('#toast')).toBeVisible();
    await undoClick(page);
    await expect(page.locator('#toast'), 'the open toast is closed').toBeHidden();
    expect(await cardKey(page)).toBe(second);
    await expect(page.locator('#gvi'), 'the front, not the answer').toBeVisible();
    await expect(page.locator('#cardbox .reveal')).toHaveCount(0);
    await undoClick(page);
    expect(await cardKey(page)).toBe(first);
    expect(await snapshot(page)).toEqual(before);
    // The toast's Undo removes its step.
    await page.locator('[data-srs-act="known"]').click();
    await page.locator('[data-toast-action]').click();
    expect(await steps(page)).toHaveLength(0);
    await expect(undoButton(page)).toBeDisabled();
    // The lists screen.
    await page.locator('[data-srs-act="skip"]').click();
    await page.locator('#srslink').click();
    await expect(undoButton(page), 'greyed on the Already-known screen').toBeDisabled();
    await page.locator('[data-srs-act="undo-skip"]').click();
    expect(await steps(page), 'the list\'s Undo removes the step').toHaveLength(0);
  } finally { await app.close(); }
});

test('Cards: a born listening card disappears with the grade that bore it', async ({ browser }) => {
  const id = model.SRS_ORDER.vi[0];
  // Reviewed 4 days ago with an interval of 4 days, so it is due today (D123).
  const due = Math.round((NOW - MIN) / MIN), last = Math.round((NOW - 4 * DAY) / MIN);
  const app = await openApp(browser, { storage: jsonStorage({ kb_sm2_version: 1, kb_fsrs_vi: { [`${id}:r`]: [due, 4, 2500, 2, 3, 0, 0, last] }, kb_srs_meta: { v: 1, migratedFrom: 'kb_srs' }, kb_srs: {} }) });
  const { page } = app;
  try {
    expect(await cardKey(page)).toBe(`${id}:vi:r`);
    const before = await snapshot(page);
    await flip(page);
    await grade(page, '3');
    const records = await stored(page, 'kb_fsrs_vi');
    expect(records[`${id}:l`], 'the listening card was born').toBeTruthy();
    expect(records[`${id}:r`]).toHaveLength(9);
    await undoClick(page);
    const after = await stored(page, 'kb_fsrs_vi');
    expect(after[`${id}:l`], 'the listening card is gone').toBeUndefined();
    expect(after[`${id}:r`], 'the born flag is off').toHaveLength(8);
    expect(await snapshot(page)).toEqual({ ...before, kb_srs_ui: expect.anything() });
  } finally { await app.close(); }
});

test('Cards: the history ends at 04:00: the button greys and nothing is undone', async ({ browser }) => {
  const app = await openApp(browser);
  const { page } = app;
  try {
    await flip(page);
    await grade(page);
    await expect(undoButton(page)).toBeEnabled();
    const records = await snapshot(page);
    await page.clock.setFixedTime(new Date('2026-11-25T04:01:00+09:00'));
    await undoClick(page);
    await expect(undoButton(page)).toBeDisabled();
    expect(await stored(page, 'kb_srs_undo')).toBeNull();
    const after = await snapshot(page);
    expect(after.kb_fsrs_vi, 'the grade stays').toEqual(records.kb_fsrs_vi);
  } finally { await app.close(); }
});

test('Cards: Together stays Together; a language outside the selection is selected', async ({ browser }) => {
  const app = await openApp(browser);
  const { page } = app;
  try {
    await page.locator('#target button[data-t="zh"]').click();
    const zhCard = await cardKey(page);
    expect(zhCard).toMatch(/:zh:/);
    await flip(page);
    await grade(page);
    await page.locator('#target button[data-t="vi"]').click();
    await undoClick(page);
    await expect(page.locator('#target button.on')).toHaveAttribute('data-t', 'zh');
    expect(await stored(page, 'kb_target'), 'stored, as a click would').toBe('zh');
    expect(await cardKey(page)).toBe(zhCard);
    await page.locator('#target button[data-t="both"]').click();
    const together = await cardKey(page);
    await flip(page);
    await grade(page);
    await undoClick(page);
    await expect(page.locator('#target button.on')).toHaveAttribute('data-t', 'both');
    expect(await cardKey(page)).toBe(together);
  } finally { await app.close(); }
});

async function openLearn(page) {
  await page.locator('#nav [data-v="ff"]').click();
  await page.locator('#ffmode [data-m="cards"]').click();
  await page.locator('#ffstart').click();
}
const progressText = (page) => page.locator('#fflist > div').first().textContent();

test('Learn: grade, ↶ → the batch and its number as before; a graduation is undone; kb_ffcard is restored', async ({ browser }) => {
  const app = await openApp(browser);
  const { page } = app;
  try {
    await page.locator('#nav [data-v="ff"]').click();
    await expect(page.locator('#undo-ff'), 'not in the list mode').toHaveCount(0);
    await page.locator('#ffmode [data-m="cards"]').click();
    await expect(page.locator('#undo-ff'), 'on the start screen, greyed').toBeDisabled();
    await page.locator('#ffstart').click();
    const text1 = await progressText(page);
    expect(text1).toContain(fill(ja['ff.batch_progress'], { b: 1, i: 1, n: 10 }));
    const first = await page.locator('[data-ff-card]').getAttribute('data-ff-card');
    await page.locator('[data-ff-card]').click();
    const before = await snapshot(page);
    await page.keyboard.press('4'); // Easy: graduates at once
    const lang = 'zh';
    expect((await stored(page, `kb_fsrs_${lang}`))[`${first}:f`][3], 'graduated').toBe(2);
    expect(await progressText(page)).toContain(fill(ja['ff.batch_progress'], { b: 1, i: 2, n: 10 }));
    await undoClick(page, 'undo-ff');
    expect(await page.locator('[data-ff-card]').getAttribute('data-ff-card'), 'the same card').toBe(first);
    expect(await progressText(page), 'the batch number and position as before').toContain(fill(ja['ff.batch_progress'], { b: 1, i: 1, n: 10 }));
    await expect(page.locator('#fflist .back-line'), 'the answer side').toBeVisible();
    await expect(page.locator('#fflist')).toContainText(ja['common.undone']);
    await expect(page.locator('#fflist span:has(> svg)')).toHaveText(ja['common.undone']);
    await expect(page.locator('#fflist')).not.toContainText('↶');
    expect(await snapshot(page)).toEqual(before);
    expect((await stored(page, 'kb_fsrs_zh')) ?? {}).toEqual({});
    await expect(page.locator('#undo-ff')).toBeDisabled();
    await page.keyboard.press('3');
    await expect(page.locator('#fflist')).not.toContainText(ja['common.undone']);
  } finally { await app.close(); }
});

test('Learn and Cards share one history: ↶ opens the place of the undone action, also after a reload', async ({ browser }) => {
  const app = await openApp(browser);
  const { page } = app;
  try {
    // A Learn grade, then ↶ from the Cards tab opens Learn.
    await openLearn(page);
    const card = await page.locator('[data-ff-card]').getAttribute('data-ff-card');
    await page.locator('[data-ff-card]').click();
    await page.keyboard.press('3');
    await page.locator('#nav [data-v="cards"]').click();
    await undoClick(page);
    await expect(page.locator('#v-ff'), 'Learn is shown').toBeVisible();
    await expect(page.locator('#fflang .on')).toHaveAttribute('data-l', 'zh');
    expect(await page.locator('[data-ff-card]').getAttribute('data-ff-card')).toBe(card);
    await expect(page.locator('#fflist .back-line')).toBeVisible();
    // A Cards grade, then ↶ from Learn opens the Cards tab.
    await page.locator('#nav [data-v="cards"]').click();
    const key = await cardKey(page);
    await flip(page);
    await grade(page);
    await page.locator('#nav [data-v="ff"]').click();
    await undoClick(page, 'undo-ff');
    await expect(page.locator('#v-cards')).toBeVisible();
    expect(await cardKey(page)).toBe(key);
    // After a reload the batch of that moment comes back from the step.
    await page.locator('#nav [data-v="ff"]').click();
    await page.locator('#ffmode [data-m="cards"]').click();
    await page.locator('[data-ff-card]').click();
    await page.keyboard.press('3');
    const progress = await progressText(page);
    await page.reload();
    await page.locator('#cardbox .stage').waitFor();
    await undoClick(page);
    await expect(page.locator('#v-ff')).toBeVisible();
    expect(await progressText(page), 'the batch as it was before the grade').toContain(fill(ja['ff.batch_progress'], { b: 1, i: 1, n: 10 }));
    expect(progress, 'before the reload the grade had moved it on').toContain(fill(ja['ff.batch_progress'], { b: 1, i: 2, n: 10 }));
  } finally { await app.close(); }
});

test('Keyboard: Ctrl+Z, and ⌘Z where the platform is a Mac; typed text keeps its own undo; other tabs ignore it', async ({ browser }) => {
  const app = await openApp(browser);
  const { page } = app;
  try {
    await asPlatform(page, 'Win32');
    const first = await cardKey(page);
    await flip(page);
    await grade(page);
    const second = await cardKey(page);
    await expect(undoButton(page)).toHaveAttribute('title', fill(ja['common.undo_title'], { keys: 'Ctrl+Z' }));
    await expect(page.locator('#gvi'), 'an untouched input').toBeFocused();
    // A typed input keeps its own text undo.
    await page.keyboard.type('abc');
    await page.keyboard.press('Control+z');
    expect(await cardKey(page)).toBe(second);
    expect(await steps(page)).toHaveLength(1);
    // Other tabs ignore it.
    await page.locator('#nav [data-v="rules"]').click();
    await page.keyboard.press('Control+z');
    expect(await steps(page)).toHaveLength(1);
    await page.locator('#nav [data-v="cards"]').click();
    expect(await cardKey(page)).toBe(second);
    // Ctrl+Z on an untouched input undoes the grade.
    await page.locator('#gvi').fill('');
    await page.evaluate(() => { const input = document.querySelector('#gvi'); delete input.dataset.typed; input.focus(); });
    await page.keyboard.press('Control+z');
    expect(await cardKey(page)).toBe(first);
    expect(await steps(page)).toHaveLength(0);
    // With an empty history the browser's default stays.
    const prevented = await page.evaluate(() => new Promise((resolve) => {
      addEventListener('keydown', (event) => setTimeout(() => resolve(event.defaultPrevented)), { once: true });
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }));
    }));
    expect(prevented).toBe(false);
    // ⌘Z with the platform reported as a Mac.
    await page.evaluate(() => Object.defineProperty(Navigator.prototype, 'platform', { configurable: true, get: () => 'MacIntel' }));
    await grade(page);
    await flip(page);
    await grade(page);
    await expect(undoButton(page)).toHaveAttribute('title', fill(ja['common.undo_title'], { keys: '⌘Z' }));
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Control+z');
    expect(await steps(page), 'Ctrl+Z does nothing on a Mac').toHaveLength(2);
    await page.keyboard.press('Meta+z');
    expect(await steps(page)).toHaveLength(1);
  } finally { await app.close(); }
});

for (const [code, locale, strings] of [['en', 'en-US', en], ['ja', 'ja-JP', ja], ['ko', 'ko-KR', ko]]) for (const width of [390, 1280]) {
  test(`Layout ${code} ${width}: the word does not move, nothing overflows, the button has a title`, async ({ browser }) => {
    test.skip(code !== 'ja', 'D71: Japanese-only UI');
    const app = await openApp(browser, { code, locale, viewport: { width, height: 844 } });
    const { page } = app;
    try {
      await asPlatform(page, 'Win32');
      const top = () => page.locator('#cardbox .giant').evaluate((el) => el.getBoundingClientRect().top + scrollY);
      const withButton = await top();
      await page.locator('#cardbox').evaluate(() => document.querySelector('.undo-slot').style.display = 'none');
      expect(await top(), 'the word keeps its y position').toBe(withButton);
      await page.locator('#cardbox').evaluate(() => document.querySelector('.undo-slot').style.display = '');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no horizontal overflow').toBe(true);
      const box = await undoButton(page).boundingBox();
      expect([box.width, box.height]).toEqual([36, 36]);
      await expect(undoButton(page)).toHaveAttribute('aria-label', fill(strings['common.undo_title'], { keys: 'Ctrl+Z' }));
      // The progress line to the card: the button is under the progress bar and clear of the header.
      const bar = await page.locator('.progress').boundingBox();
      // D119: on a phone it stands to the left of the bar, not below it.
      if (width === 390) expect(box.x + box.width).toBeLessThanOrEqual(bar.x);
      else expect(box.y).toBeGreaterThan(bar.y + bar.height);
      expect(box.y + box.height).toBeLessThan(withButton - (await page.evaluate(() => scrollY)));
    } finally { await app.close(); }
  });
}

test('Layout 375 × 667: after a grade the page stays scrolled but the button is below the header', async ({ browser }) => {
  const app = await openApp(browser, { code: 'ja', locale: 'ja-JP', viewport: { width: 375, height: 667 } });
  const { page } = app;
  try {
    await flip(page);
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    expect(await page.evaluate(() => scrollY), 'the page is scrolled').toBeGreaterThan(100);
    await grade(page);
    const header = await page.locator('header').boundingBox();
    const box = await undoButton(page).boundingBox();
    expect(box.y, 'the button is not under the sticky header').toBeGreaterThanOrEqual(header.y + header.height);
    expect(box.y + box.height).toBeLessThan(667);
    // Also after ↶.
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await undoClick(page);
    const after = await undoButton(page).boundingBox();
    expect(after.y).toBeGreaterThanOrEqual(header.y + header.height);
  } finally { await app.close(); }
});
