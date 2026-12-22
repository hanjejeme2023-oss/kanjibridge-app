// Sound pairs (docs/STAGE3_1_SPEC.md §5, §9.2, D56, D63–D66) and the typed-answer fix D67 in Cards.
// Fixed clock (2026-11-24 10:00 JST), seeded random numbers, stubbed voices, as cards.spec.js.
import { test, expect } from '@playwright/test';
import { openApp, nav, model, catalogs, jsonStorage } from './lib/i18n.js';

const ja = catalogs.ja;

const stored = (page, key) => page.evaluate((key) => { const v = localStorage.getItem(key); return v === null ? null : JSON.parse(v); }, key);
const storage = (page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map((key) => [key, localStorage.getItem(key)])));
const pairId = (page) => page.locator('#pairsbox .stage').getAttribute('data-pair');
const counter = (page) => page.locator('#pairsbox .stage .sub.small').first().textContent();
const speech = (page) => page.evaluate(() => window.__speech.map((row) => row[0]));

async function openPairs(browser, options = {}) {
  const app = await openApp(browser, options);
  await nav(app.page, 'rules');
  await app.page.locator('#pairsmode button[data-p="pairs"]').click();
  await expect(app.page.locator('#pairsbox .stage')).toBeVisible();
  return app;
}
async function setDir(page, value) { await page.locator(`#pairsdir button[data-d="${value}"]`).click(); await expect(page.locator('#pairsbox .stage')).toBeVisible(); }
async function showBack(page) { await page.locator('#pflip').click(); await expect(page.locator('#pairsbox .reveal')).toBeVisible(); }
async function rate(page, which) { await page.locator(`#pairsbox [data-pr="${which}"]`).click(); }
// Keys go to the page, not to the answer box (as a person who clicked outside it).
async function blurInput(page) { await page.evaluate(() => document.activeElement?.blur()); }

test('Sound pairs: a mode inside the Sound rules tab; Rules mode is as before', async ({ browser }) => {
  const app = await openApp(browser);
  const { page } = app;
  try {
    expect(await page.locator('#nav [data-v]').count(), 'no new top-level tab').toBe(5);
    await nav(page, 'rules');
    await expect(page.locator('#pairsmode button.on')).toHaveText(ja['pairs.rules_tab']);
    await expect(page.locator('#pairsmode [role="group"]'), 'N2: the switch has a name').toHaveAttribute('aria-label', ja['pairs.mode_label']);
    await expect(page.locator('#rulebar')).toBeVisible();
    await expect(page.locator('#pairsbox')).toBeHidden();
    await expect(page.locator('#v-rules .tab-explain')).toHaveText(ja['rules.explain']);
    await page.locator('#pairsmode button[data-p="pairs"]').click();
    await expect(page.locator('#rulebar')).toBeHidden();
    await expect(page.locator('#ruledetail')).toBeHidden();
    await expect(page.locator('#pairsbox .stage')).toBeVisible();
    await expect(page.locator('#v-rules .tab-explain')).toHaveText(ja['pairs.explain']);
    await page.locator('#pairsmode button[data-p="rules"]').click();
    await expect(page.locator('#rulebar')).toBeVisible();
    await expect(page.locator('#pairsbox')).toBeHidden();
    await expect(page.locator('#v-rules .tab-explain')).toHaveText(ja['rules.explain']);
    // The Rules quiz still works with its keys, and its button is not reachable in pairs mode.
    await page.locator('#ruletest').click();
    await expect(page.locator('input[data-test-cell]').first()).toBeVisible();
  } finally { await app.close(); }
});

test('Sound pairs: each direction shows the given reading and asks for the other', async ({ browser }) => {
  const app = await openPairs(browser);
  const { page } = app;
  try {
    await setDir(page, 'vi-zh');
    let id = await pairId(page), word = model.WORD_BY_ID.get(id);
    await expect(page.locator('#pairsbox .stage')).toHaveAttribute('data-dir', 'vi-zh');
    await expect(page.locator('#pairsbox .stage')).toContainText(word.v);
    await expect(page.locator('#pairsbox .stage')).not.toContainText(word.p);
    await expect(page.locator('#pairsbox .stage .giant')).toHaveText(word.j);
    await setDir(page, 'zh-vi');
    id = await pairId(page); word = model.WORD_BY_ID.get(id);
    await expect(page.locator('#pairsbox .stage')).toHaveAttribute('data-dir', 'zh-vi');
    await expect(page.locator('#pairsbox .stage')).toContainText(word.p);
    await expect(page.locator('#pairsbox .stage')).not.toContainText(word.v);
    await setDir(page, 'mix');
    const dirs = new Set();
    for (let i = 0; i < 12; i++) {
      dirs.add(await page.locator('#pairsbox .stage').getAttribute('data-dir'));
      await showBack(page);
      await rate(page, 'good');
      if (await page.locator('#pairsbox .done').count()) break;
    }
    expect([...dirs].sort(), 'Mixed draws both directions within a round').toEqual(['vi-zh', 'zh-vi']);
    expect(await stored(page, 'kb_pairs_dir')).toBe('mix');
  } finally { await app.close(); }
});

test('Sound pairs: the back shows both readings with one colour per character, rule tags and the practice note', async ({ browser }) => {
  const app = await openPairs(browser);
  const { page } = app;
  try {
    await setDir(page, 'vi-zh');
    const word = model.WORD_BY_ID.get(await pairId(page));
    await showBack(page);
    await expect(page.locator('#pairsbox .reveal')).toContainText(word.v);
    await expect(page.locator('#pairsbox .reveal')).toContainText(word.p.normalize('NFC'));
    await expect(page.locator('#pairsbox .reveal')).toContainText(ja['cards.practice_note']);
    const chars = [...word.j].length;
    expect(await page.locator('#pairsbox .giant span[style*="background"]').count(), 'one colour per character').toBe(chars);
    expect(await page.locator('#pairsbox .val span[style*="background"]').count(), 'both readings are coloured').toBe(chars * 2);
    await expect(page.locator('#pairsbox .rate [data-pr]')).toHaveCount(2);
  } finally { await app.close(); }
});

test('Sound pairs: a typed answer is compared with the verdict; nothing typed shows no "You:" line', async ({ browser }) => {
  const app = await openPairs(browser);
  const { page } = app;
  try {
    await setDir(page, 'vi-zh');
    let word = model.WORD_BY_ID.get(await pairId(page));
    await page.locator('#pguess').fill(word.p);
    await page.locator('#pguess').press('Enter');
    await expect(page.locator('#pairsbox .reveal')).toBeVisible();
    await expect(page.locator('#pairsbox .you.ok')).toContainText(ja['common.correct']);
    await rate(page, 'good');
    word = model.WORD_BY_ID.get(await pairId(page));
    await page.locator('#pguess').fill('qqq');
    await page.locator('#pguess').press('Enter');
    await expect(page.locator('#pairsbox .you.ng')).toHaveText(word.p.normalize('NFC'));
    await expect(page.locator('#pairsbox .you.sub')).toBeVisible();
    await rate(page, 'good');
    await showBack(page);
    await expect(page.locator('#pairsbox .you'), 'no answer typed: no You line and no verdict').toHaveCount(0);
  } finally { await app.close(); }
});

test('Sound pairs: Again brings the word back at the end; the counter, the end screen and the next round', async ({ browser }) => {
  const app = await openPairs(browser);
  const { page } = app;
  try {
    await setDir(page, 'vi-zh');
    expect((await counter(page)).trim()).toBe('1 / 20');
    const first = await pairId(page);
    await showBack(page); await rate(page, 'again');
    expect((await counter(page)).trim(), 'Again does not count the word as finished').toBe('1 / 20');
    expect(await pairId(page)).not.toBe(first);
    await showBack(page); await rate(page, 'good');
    expect((await counter(page)).trim()).toBe('2 / 20');
    const seen = [];
    for (let i = 0; i < 40 && !(await page.locator('#pairsbox .done').count()); i++) {
      seen.push(await pairId(page));
      await showBack(page); await rate(page, 'good');
    }
    expect(seen, 'the first word came back at the end of the round').toContain(first);
    await expect(page.locator('#pairsbox .done')).toContainText(ja['pairs.round_done']);
    const roundOne = new Set(seen);
    await page.locator('#pnext').click();
    await expect(page.locator('#pairsbox .stage')).toBeVisible();
    expect((await counter(page)).trim()).toBe('1 / 20');
    expect(roundOne.has(await pairId(page)), 'no word of the finished round is taken again').toBe(false);
  } finally { await app.close(); }
});

test('Sound pairs: keys Enter, Space, 1, 3, V and C; the Rules quiz keys do nothing here', async ({ browser }) => {
  const app = await openPairs(browser);
  const { page } = app;
  try {
    await setDir(page, 'vi-zh');
    // Enter in the answer box shows the back.
    await page.locator('#pguess').press('Enter');
    await expect(page.locator('#pairsbox .reveal')).toBeVisible();
    // 1 = Again, 3 = Good.
    const first = await pairId(page);
    await blurInput(page);
    await page.keyboard.press('1');
    await expect(page.locator('#pairsbox .stage .reveal')).toHaveCount(0);
    expect(await pairId(page)).not.toBe(first);
    expect((await counter(page)).trim()).toBe('1 / 20');
    // On the front the answer keys do nothing; Space shows the back.
    await blurInput(page);
    await page.keyboard.press('3');
    await expect(page.locator('#pairsbox .reveal')).toHaveCount(0);
    await page.keyboard.press(' ');
    await expect(page.locator('#pairsbox .reveal')).toBeVisible();
    // V and C speak the Vietnamese and the Chinese reading of the word.
    const word = model.WORD_BY_ID.get(await pairId(page));
    const before = (await speech(page)).length;
    await page.keyboard.press('v');
    await page.keyboard.press('c');
    const said = (await speech(page)).slice(before);
    expect(said).toEqual([word.v, word.z]);
    await page.keyboard.press('3');
    await expect(page.locator('#pairsbox .reveal')).toHaveCount(0);
    expect((await counter(page)).trim()).toBe('2 / 20');
    // Nothing of the Rules tab reacts: its quiz was not started by these keys.
    await page.locator('#pairsmode button[data-p="rules"]').click();
    await expect(page.locator('input[data-test-cell]')).toHaveCount(0);
  } finally { await app.close(); }
});

test('Sound pairs: "Play the answer automatically" speaks the given reading, then the recalled one; Off is silent', async ({ browser }) => {
  const app = await openPairs(browser);
  const { page } = app;
  try {
    await setDir(page, 'vi-zh');
    const word = model.WORD_BY_ID.get(await pairId(page));
    let before = (await speech(page)).length;
    await showBack(page);
    expect((await speech(page)).slice(before), 'the recalled reading is spoken on the back').toEqual([word.z]);
    await rate(page, 'good');
    const next = model.WORD_BY_ID.get(await pairId(page));
    expect((await speech(page)).slice(-1), 'the given reading is spoken on the next front').toEqual([next.v]);
    // The switch lives in the Cards tab: turn it off there and come back (the round is kept).
    await nav(page, 'cards');
    await page.locator('#autoplay').click();
    await expect.poll(() => stored(page, 'kb_auto')).toBe(false);
    await nav(page, 'rules');
    await expect(page.locator('#pairsbox .stage')).toBeVisible();
    before = (await speech(page)).length;
    await showBack(page); await rate(page, 'good');
    await showBack(page);
    expect((await speech(page)).length, 'nothing is played when it is off').toBe(before);
  } finally { await app.close(); }
});

test('Sound pairs: a whole round writes only kb_pairs_dir', async ({ browser }) => {
  const app = await openPairs(browser);
  const { page } = app;
  try {
    const before = await storage(page);
    await setDir(page, 'zh-vi');
    for (let i = 0; i < 40 && !(await page.locator('#pairsbox .done').count()); i++) {
      await showBack(page);
      await rate(page, i % 3 === 0 ? 'again' : 'good');
    }
    await expect(page.locator('#pairsbox .done')).toBeVisible();
    await page.locator('#pnext').click();
    await expect(page.locator('#pairsbox .stage')).toBeVisible();
    const after = await storage(page);
    expect(after).toEqual({ ...before, kb_pairs_dir: '"zh-vi"' });
  } finally { await app.close(); }
});

test('Sound pairs: studied words come first; the round survives a tab switch and is lost on reload', async ({ browser }) => {
  const studiedId = model.WORDS[40].id;
  const app = await openPairs(browser, { storage: jsonStorage({ kb_sm2_version: 1, kb_srs_known: [`${studiedId}:vi:r`] }) });
  const { page } = app;
  try {
    await setDir(page, 'vi-zh');
    expect(await pairId(page), 'the only studied word is first').toBe(studiedId);
    await showBack(page); await rate(page, 'good');
    const second = await pairId(page);
    await page.locator('#pguess').fill('abc');
    await nav(page, 'cards');
    await nav(page, 'rules');
    await expect(page.locator('#pairsmode button[data-p="pairs"]')).toHaveText(catalogs.ja['pairs.title']);
    expect(await pairId(page), 'same word after the switch').toBe(second);
    expect((await counter(page)).trim()).toBe('2 / 20');
    await expect(page.locator('#pguess')).toHaveValue('abc');
    await expect(page.locator('#v-rules .tab-explain')).toHaveText(catalogs.ja['pairs.explain']);
    await page.reload();
    await page.locator('#cardbox .stage, #cardbox .done').waitFor();
    await nav(page, 'rules');
    await expect(page.locator('#pairsmode button.on')).toHaveText(catalogs.ja['pairs.rules_tab']);
    await page.locator('#pairsmode button[data-p="pairs"]').click();
    expect((await counter(page)).trim(), 'a new round after a reload').toBe('1 / 20');
    expect(await stored(page, 'kb_pairs_dir'), 'the direction is kept').toBe('vi-zh');
  } finally { await app.close(); }
});

test('Sound pairs: a four-character word with long readings does not overflow at 390px', async ({ browser }) => {
  const words = model.WORDS.filter((word) => word.p && word.v && [...word.j].length === 4);
  const longest = words.reduce((a, b) => (a.p.length + a.v.length >= b.p.length + b.v.length ? a : b));
  const app = await openPairs(browser, { viewport: { width: 390, height: 800 }, storage: jsonStorage({ kb_sm2_version: 1, kb_srs_known: [`${longest.id}:vi:r`] }) });
  const { page } = app;
  try {
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    expect(await pairId(page)).toBe(longest.id);
    for (const dir of ['vi-zh', 'zh-vi']) {
      await setDir(page, dir);
      expect(await pairId(page)).toBe(longest.id);
      expect(await fits(), `front ${dir}`).toBe(true);
      await page.locator('#pguess').fill(longest.p.replace(/\s/g, '').toLowerCase());
      await page.locator('#pguess').press('Enter');
      await expect(page.locator('#pairsbox .reveal')).toBeVisible();
      expect(await fits(), `back ${dir}`).toBe(true);
    }
  } finally { await app.close(); }
});

test('Cards: D67 typed answer for a word like 北歐 (běiōu) marks every syllable right', async ({ browser }) => {
  const id = 'w11289';
  const word = model.WORD_BY_ID.get(id);
  expect(word.p.normalize('NFC')).toBe('běiōu');
  const NOW = new Date('2026-11-24T10:00:00+09:00').getTime();
  const due = Math.round((NOW - 60000) / 60000), last = Math.round((NOW - 3 * 86400000) / 60000);
  const app = await openApp(browser, { storage: jsonStorage({ kb_sm2_version: 1, kb_target: 'zh', kb_fsrs_zh: { [`${id}:r`]: [due, 3, 2500, 2, 3, 0, 0, last] }, kb_srs_meta: { v: 1, migratedFrom: 'kb_srs' }, kb_srs: {} }) });
  const { page } = app;
  try {
    expect(await page.locator('#cardbox .stage').getAttribute('data-card')).toBe(`${id}:zh:r`);
    await page.locator('#gzh').fill('bei ou');
    await page.locator('#flip').click();
    await expect(page.locator('#cardbox .reveal')).toBeVisible();
    await expect(page.locator('#cardbox .you.ok')).toContainText(ja['common.correct']);
    await expect(page.locator('#cardbox .you.sub .ng'), 'no syllable is marked wrong').toHaveCount(0);
  } finally { await app.close(); }
});

// D69: when the whole typed answer is judged Correct, every typed syllable is shown as correct, also without spaces or tone marks.
const typedWithout = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s']/g, '').toLowerCase();

test('Cards: D69 "beiou" and "xian" typed as one string are judged Correct and no syllable is marked wrong', async ({ browser }) => {
  const NOW = new Date('2026-11-24T10:00:00+09:00').getTime();
  const due = Math.round((NOW - 60000) / 60000), last = Math.round((NOW - 3 * 86400000) / 60000);
  // 北歐 (běiōu) has no apostrophe in the data; 平安 (píng'ān) and 可愛 (kě'ài) have one: the same display, as `xian` for xī'ān.
  const cases = [['w11289', 'beiou'], ['w00916', 'pingan'], ['w00819', 'keai']];
  for (const [id] of cases) expect(typedWithout(model.WORD_BY_ID.get(id).p)).toBe(cases.find((row) => row[0] === id)[1]);
  for (const [id, typed] of cases) {
    const app = await openApp(browser, { storage: jsonStorage({ kb_sm2_version: 1, kb_target: 'zh', kb_fsrs_zh: { [`${id}:r`]: [due, 3, 2500, 2, 3, 0, 0, last] }, kb_srs_meta: { v: 1, migratedFrom: 'kb_srs' }, kb_srs: {} }) });
    const { page } = app;
    try {
      expect(await page.locator('#cardbox .stage').getAttribute('data-card')).toBe(`${id}:zh:r`);
      await page.locator('#gzh').fill(typed);
      await page.locator('#flip').click();
      await expect(page.locator('#cardbox .you.ok')).toContainText(ja['common.correct']);
      await expect(page.locator('#cardbox .you.sub .ng'), `${typed}: no syllable is marked wrong`).toHaveCount(0);
      expect((await page.locator('#cardbox .you.sub .ok').allTextContents()).join(''), 'the typed text is all in the correct style').toBe(typed);
    } finally { await app.close(); }
  }
});

test('Sound pairs: D69 a correct answer typed without tone marks and spaces shows no wrong syllable; a wrong one still does', async ({ browser }) => {
  const app = await openPairs(browser);
  const { page } = app;
  try {
    await setDir(page, 'vi-zh');
    let word = model.WORD_BY_ID.get(await pairId(page));
    await page.locator('#pguess').fill(typedWithout(word.p));
    await page.locator('#pguess').press('Enter');
    await expect(page.locator('#pairsbox .you.ok')).toContainText(ja['common.correct']);
    await expect(page.locator('#pairsbox .you.sub .ng')).toHaveCount(0);
    await rate(page, 'good');
    word = model.WORD_BY_ID.get(await pairId(page));
    await page.locator('#pguess').fill('xaxa');
    await page.locator('#pguess').press('Enter');
    await expect(page.locator('#pairsbox .you.sub .ng')).not.toHaveCount(0);
  } finally { await app.close(); }
});
