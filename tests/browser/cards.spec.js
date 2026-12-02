// Stage 3 Cards tab (docs/STAGE3_SPEC.md §13.2). Fixed clock, seeded storage, Japanese UI, stubbed voices.
// Parity no longer compares the Cards view (§13.3); these tests replace P1-01..07, P3 reviews, P5 Cards, P6/P7 Cards parts and P8.
import { test, expect } from '@playwright/test';
import { openApp, model, catalogs, jsonStorage } from './lib/i18n.js';
import { installStorage } from '../unit/srs/fake-storage.js';
import { preview } from '../../src/app/srs/scheduler.js';
import { resetStoreCache } from '../../src/app/srs/store.js';

const ja = catalogs.ja;
const NOW = new Date('2026-11-24T10:00:00+09:00').getTime();
const DAY = 86400000;
const fill = (text, params = {}) => text.replace(/\{(\w+)\}/g, (_, name) => String(params[name]));

const cardKey = (page) => page.locator('#cardbox .stage').getAttribute('data-card');
const stored = (page, key) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);
const allStorage = (page) => page.evaluate(() => Object.keys(localStorage).sort().map((key) => [key, localStorage.getItem(key)]));
const word = (key) => model.WORD_BY_ID.get(key.split(':')[0]);

// The app's own label rule for ja (§6.4), computed from the scheduler with the page's stored records.
function jaLabel(ms) {
  const minutes = ms / 60000, days = ms / DAY;
  const one = (n) => n.toLocaleString('ja-JP', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  if (minutes < 60) return fill(ja['cards.interval_min'], { n: Math.max(1, Math.round(minutes)) });
  if (ms < DAY) return fill(ja['cards.interval_hours'], { n: Math.round(ms / 3600000) });
  if (days < 30) return fill(ja['cards.interval_days'], { n: Math.round(days) });
  if (days < 365) return fill(ja['cards.interval_months'], { n: one(days / 30) });
  return fill(ja['cards.interval_years'], { n: one(days / 365) });
}
async function expectedLabels(page, key, at) {
  const fake = installStorage();
  for (const [name, value] of await allStorage(page)) fake.setItem(name, value);
  resetStoreCache();
  return preview(key, new Date(at)).map(jaLabel);
}

async function flip(page, answer = '') {
  const input = page.locator('#gvi, #gzh');
  if (answer) await input.fill(answer);
  await input.press('Enter');
  await expect(page.locator('#cardbox .reveal')).toBeVisible();
}
async function gradeCard(page, key) {
  const before = await cardKey(page);
  await page.keyboard.press(key);
  await expect.poll(async () => (await page.locator('#cardbox .stage').count()) ? cardKey(page) : 'done').not.toBe(before);
}

test('reading card: labels, difference, other language, Hard note, grade and reload', async ({ browser }) => {
  const app = await openApp(browser);
  const { page } = app;
  try {
    const first = await cardKey(page);
    expect(first, 'first card: the first word of the Vietnamese order').toBe(`${model.SRS_ORDER.vi[0]}:vi:r`);
    const w = word(first);
    await expect(page.locator('#queueinfo')).toHaveText(/^残り 10 枚・約\d+分$/);
    // Difference: keep the first syllable, change the last one.
    const syllables = w.v.split(' ');
    const typed = [...syllables.slice(0, -1), 'xyz'].join(' ');
    const labels = await expectedLabels(page, first, NOW);
    await flip(page, typed);
    await expect(page.locator('#cardbox .rate small'), 'labels match preview').toHaveText(labels);
    const yours = page.locator('#cardbox .you.sub').first();
    await expect(yours.locator('span.ng'), 'difference: wrong syllable').toHaveText('xyz');
    await expect(yours.locator('b'), 'difference: right syllable').toHaveText(syllables.at(-1));
    await expect(yours, 'difference: arrow').toContainText('→');
    await expect(page.locator('#cardbox .reveal'), 'other language line').toContainText(`${ja['lang.short_zh']}${w.z} ${w.p}`);
    await expect(page.locator('#cardbox .reveal'), 'Hard note on back 1').toContainText(ja['cards.hard_note']);
    await expect(page.locator('#cardbox .example'), 'examples: card language only').toHaveCount(model.EXAMPLES.get(`${w.id}:vi:card`) ? 1 : 0);
    await gradeCard(page, '3');
    const card = (await stored(page, 'kb_fsrs_vi'))[`${w.id}:r`];
    expect(card[3], 'graded Good: learning').toBe(1);
    expect(card[0] * 60000, 'graded Good: due in 10 min').toBe(NOW + 10 * 60000);
    // Backs 2..5 show the note, back 6 does not.
    for (let back = 2; back <= 6; back += 1) {
      await flip(page);
      const note = page.locator('#cardbox .reveal', { hasText: ja['cards.hard_note'] });
      await expect(note, `Hard note on back ${back}`).toHaveCount(back <= 5 ? 1 : 0);
      if (back < 6) await gradeCard(page, '4');
    }
    expect((await stored(page, 'kb_srs_ui')).hardNote).toBe(5);
    const current = await cardKey(page);
    const queue = await page.locator('#queueinfo').textContent();
    await page.reload();
    await page.locator('#cardbox .stage').waitFor();
    expect(await cardKey(page), 'reload: same card').toBe(current);
    await expect(page.locator('#queueinfo'), 'reload: same queue').toHaveText(queue);
    expect((await stored(page, 'kb_srs_day')).vi.new, 'reload: introduced cards kept').toHaveLength(6);
  } finally { await app.close(); }
});

test('header, toolbar counts and Together alternation', async ({ browser }) => {
  const app = await openApp(browser);
  const { page } = app;
  try {
    const total = Number((await page.locator('#count-cards').textContent()).replace(/,/g, ''));
    await expect(page.locator('#topstat'), 'header at 1280').toHaveText(fill(ja['header.topstat'], { due: 10, learned: 0, total: total.toLocaleString('ja-JP') }));
    const count = (t) => page.locator(`#target button[data-t="${t}"] .tabcount`);
    await expect(count('vi')).toHaveText('10');
    await expect(count('zh')).toHaveText('10');
    await expect(count('both')).toHaveText('20');
    await expect(page.locator('#target button[data-t="vi"]')).toHaveAttribute('aria-label', fill(ja['cards.target_count_label'], { lang: ja['lang.vi'], n: 10 }));
    await flip(page);
    await gradeCard(page, '4');
    await expect(count('vi'), 'Easy: the card leaves today').toHaveText('9');
    await expect(count('both')).toHaveText('19');
    await page.locator('#target button[data-t="both"]').click();
    await expect(page.locator('#srssettings select'), 'Together: two selects').toHaveCount(2);
    const seen = [];
    for (let index = 0; index < 4; index += 1) {
      const key = await cardKey(page);
      seen.push(key.split(':')[1]);
      await expect(page.locator('#cardbox .stage > div > span').first(), 'Together tag').toHaveText(key.includes(':vi:') ? ja['lang.vi'] : ja['lang.zh']);
      await flip(page);
      await gradeCard(page, '4');
    }
    // The last graded card was Vietnamese, so Together goes on with Chinese, then alternates.
    expect(seen, 'Together alternates').toEqual(['zh', 'vi', 'zh', 'vi']);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('#topstat'), 'no header count at 390').toBeHidden();
  } finally { await app.close(); }
});

test('Already know, Skip today, Undo, lists, Restore and the day change at 04:00', async ({ browser }) => {
  const app = await openApp(browser);
  const { page } = app;
  try {
    const link = page.locator('#srslink');
    const skipped = async () => (await stored(page, 'kb_srs_day')).vi.skipped;
    await expect(link, 'lists link hidden when both lists are empty').toBeHidden();
    const first = await cardKey(page);
    await page.locator('[data-srs-act="known"]').click();
    await expect(page.locator('#toast')).toContainText(ja['cards.known_toast']);
    await expect(link).toHaveText(fill(ja['cards.known_link'], { n: 1 }));
    expect(await stored(page, 'kb_srs_known')).toEqual([first]);
    await page.locator('#toast [data-toast-action]').click();
    await expect(link, 'toast Undo restores').toBeHidden();
    expect(await stored(page, 'kb_srs_known')).toEqual([]);
    const known = await cardKey(page);
    await page.locator('[data-srs-act="known"]').click();
    const skip1 = await cardKey(page);
    await page.locator('[data-srs-act="skip"]').click();
    await expect(page.locator('#toast')).toContainText(ja['cards.skipped_toast']);
    const skip2 = await cardKey(page);
    await page.locator('[data-srs-act="skip"]').click();
    expect(new Set([known, skip1, skip2]).size).toBe(3);
    expect(await skipped()).toEqual([skip1, skip2]);
    await expect(link).toHaveText(fill(ja['cards.lists_link'], { known: fill(ja['cards.known_link'], { n: 1 }), skipped: fill(ja['cards.skipped_link'], { n: 2 }) }));
    await link.click();
    await expect(page.locator('#cardbox h3').first()).toHaveText(ja['cards.known_title']);
    await expect(page.locator('#cardbox h3').nth(1)).toHaveText(fill(ja['cards.skipped_title'], { n: 2 }));
    await expect(page.locator('#cardbox')).toContainText(ja['cards.skipped_note']);
    await expect(page.locator('[data-srs-act="undo-skip"]')).toHaveCount(2);
    await page.locator(`[data-srs-act="undo-skip"][data-key="${skip1}"]`).click();
    await expect(page.locator('[data-srs-act="undo-skip"]'), 'Undo removes the row').toHaveCount(1);
    expect(await skipped()).toEqual([skip2]);
    await page.locator('[data-srs-act="back"]').click();
    // Undo returns the card to the queue: skipping on, it comes back today.
    let found = false;
    for (let step = 0; step < 10 && !found; step += 1) {
      if (await cardKey(page) === skip1) found = true;
      else await page.locator('[data-srs-act="skip"]').click();
    }
    expect(found, 'the un-skipped card is shown again today').toBe(true);
    await link.click();
    await page.locator(`[data-srs-act="restore"][data-key="${known}"]`).click();
    await expect(page.locator('[data-srs-act="restore"]')).toHaveCount(0);
    await page.locator('[data-srs-act="back"]').click();
    const left = (await skipped()).length;
    await expect(link).toHaveText(fill(ja['cards.skipped_link'], { n: left }));
    // 03:59 next morning is still the same study day; 04:01 is a new one.
    await page.clock.setFixedTime(new Date('2026-11-25T03:59:00+09:00'));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(link, 'before 04:00: still skipped').toHaveText(fill(ja['cards.skipped_link'], { n: left }));
    await page.clock.setFixedTime(new Date('2026-11-25T04:01:00+09:00'));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(link, 'after 04:00: the skipped list and the link are gone').toBeHidden();
    await expect(page.locator('#queueinfo'), 'after 04:00: a full new day').toHaveText(/^残り 10 枚/);
    expect((await stored(page, 'kb_srs_day')).day).toBe('2026-11-25');
    expect(await skipped()).toEqual([]);
    expect(model.SRS_ORDER.vi.slice(0, 10).map((id) => `${id}:vi:r`), 'skipped cards are in the new queue').toEqual(expect.arrayContaining([skip2]));
  } finally { await app.close(); }
});

test('completion, 5 more, the > 20 warning and practice writing nothing', async ({ browser }) => {
  const ids = model.SRS_ORDER.vi.slice(0, 25);
  const minute = (t) => Math.floor(t / 60000);
  const app = await openApp(browser, { storage: jsonStorage({
    kb_srs_cfg: { v: 1, newPerDay: { main: { vi: 20 } } },
    kb_srs_day: { day: '2026-11-24', zh: { new: [], extra: 0, skipped: [] }, vi: { new: ids, extra: 5, skipped: [] }, ff: { batches: 0, items: [] } },
    kb_fsrs_vi: Object.fromEntries(ids.map((id, index) => [`${id}:r`, [minute(NOW + 5 * DAY), 8, 5, 2, 2, 0, 0, minute(NOW - (index + 1) * 60000)]])),
  }) });
  const { page } = app;
  try {
    await expect(page.locator('#cardbox .done h2'), 'completion').toHaveText(fill(ja['cards.done_title_lang'], { lang: ja['lang.vi'] }));
    await expect(page.locator('#cardbox .done'), 'more than 20 new today: warning').toContainText(ja['cards.more_warning']);
    await expect(page.locator('#cardbox .done')).toContainText(ja['cards.practice_note']);
    await expect(page.locator('#queueinfo')).toHaveText('');
    const before = await allStorage(page);
    await page.locator('[data-srs-act="practice"]').click();
    await expect(page.locator('#cardbox .stage'), 'practice tag').toContainText(ja['cards.practice_tag']);
    const practiced = await cardKey(page);
    expect(practiced, 'practice: today\'s graded cards first (oldest first)').toBe(`${ids[24]}:vi:r`);
    await flip(page, 'zzz');
    await expect(page.locator('#cardbox .rate button'), 'practice: Again and Good only').toHaveCount(2);
    await gradeCard(page, '3');
    await flip(page);
    await gradeCard(page, '1');
    await page.locator('[data-srs-act="end-practice"]').click();
    await expect(page.locator('#cardbox .done')).toBeVisible();
    expect(await allStorage(page), 'practice writes nothing').toEqual(before);
    await page.locator('[data-srs-act="more"]').click();
    await expect(page.locator('#queueinfo'), '5 more').toHaveText(/^残り 5 枚/);
    expect((await stored(page, 'kb_srs_day')).vi.extra).toBe(10);
  } finally { await app.close(); }
});

test('new cards per day: 0 gives the completion screen without the warning; the select writes the setting', async ({ browser }) => {
  const app = await openApp(browser, { storage: jsonStorage({ kb_srs_cfg: { v: 1, newPerDay: { main: { vi: 0 } } } }) });
  const { page } = app;
  try {
    await expect(page.locator('#cardbox .done h2')).toHaveText(fill(ja['cards.done_title_lang'], { lang: ja['lang.vi'] }));
    await expect(page.locator('#cardbox .done')).not.toContainText(ja['cards.more_warning']);
    await page.locator('[data-srs-act="more"]').click();
    await expect(page.locator('#queueinfo'), '5 more').toHaveText(/^残り 5 枚/);
    await page.locator('#srssettings select[data-lang="vi"]').selectOption('5');
    expect((await stored(page, 'kb_srs_cfg')).newPerDay.main.vi).toBe(5);
    await expect(page.locator('#queueinfo'), '5 per day + 5 more').toHaveText(/^残り 10 枚/);
  } finally { await app.close(); }
});

test('migration from kb_srs in the browser', async ({ browser }) => {
  const ids = model.SRS_ORDER.zh.slice(100, 105);
  const boxes = [1, 2, 3, 5, 5];
  const due = [NOW - DAY, NOW - 1, NOW - 3600000, NOW + 2 * DAY, NOW + 9 * DAY];
  const app = await openApp(browser, { storage: jsonStorage({
    kb_target: 'zh',
    kb_srs: Object.fromEntries(ids.map((id, index) => [id, { box: boxes[index], due: due[index] }])),
  }) });
  const { page } = app;
  try {
    const zh = await stored(page, 'kb_fsrs_zh');
    expect(Object.keys(zh).sort(), 'migrated: one reading card per word').toEqual(ids.map((id) => `${id}:r`).sort());
    expect(await stored(page, 'kb_fsrs_vi'), 'kb_target zh: no Vietnamese cards').toBeNull();
    expect(zh[`${ids[3]}:r`].slice(1, 5), 'box 5: S 30, D 5, review, reps 5').toEqual([30, 5, 2, 5]);
    expect((await stored(page, 'kb_srs_meta')).migratedFrom).toBe('kb_srs');
    expect(Object.keys(await stored(page, 'kb_srs')), 'kb_srs kept').toHaveLength(5);
    const total = (await page.locator('#count-cards').textContent()).trim();
    await expect(page.locator('#topstat'), 'header numbers').toHaveText(fill(ja['header.topstat'], { due: 13, learned: 2, total }));
  } finally { await app.close(); }
});

for (const [name, options] of [
  ['corrupt storage', { storage: {
    kb_srs: JSON.stringify([]), kb_target: JSON.stringify({}), kb_newtoday: JSON.stringify({ date: 7, ids: {} }),
    kb_fsrs_vi: 'not-json', kb_srs_day: JSON.stringify([]), kb_srs_cfg: JSON.stringify('x'), kb_srs_known: JSON.stringify(7), kb_revkeys: '{}',
  } }],
  ['storage unavailable', { storageUnavailable: true }],
]) test(`Cards start with ${name}: a card or the completion screen, no errors`, async ({ browser }) => {
  const app = await openApp(browser, options);
  try {
    await expect(app.page.locator('#cardbox .stage, #cardbox .done')).toHaveCount(1);
    await flip(app.page);
    await gradeCard(app.page, '3');
  } finally { await app.close(); }
});
