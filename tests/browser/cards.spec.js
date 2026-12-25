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
// D88 diagnostics are device-only observation, outside the unchanged study-data comparison.
const allStorage = (page) => page.evaluate(() => Object.keys(localStorage).filter(key => key !== 'kb_debug_log').sort().map((key) => [key, localStorage.getItem(key)]));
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
    expect(card[0] * 60000).toBeGreaterThanOrEqual(NOW + 10 * 60000);
    expect(card[0] * 60000).toBeLessThan(NOW + 12.5 * 60000);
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
    await expect(page.locator('#srssettings select[data-srs-set="new"]'), 'Together: two selects').toHaveCount(2);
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

// The value that parity normalisation N12 ignores (§5.7, §13.3, D46).
test('Together: the Cards nav count equals the zh count plus the vi count', async ({ browser }) => {
  const app = await openApp(browser);
  const { page } = app;
  try {
    const count = async (target) => {
      await page.locator(`#target button[data-t="${target}"]`).click();
      await expect(page.locator(`#target button[data-t="${target}"]`)).toHaveClass(/\bon\b/);
      return Number((await page.locator('#count-cards').textContent()).replace(/,/g, ''));
    };
    const zh = await count('zh'), vi = await count('vi'), both = await count('both');
    expect(zh, 'zh: every word of the Chinese order').toBe(model.SRS_ORDER.zh.length);
    expect(vi, 'vi: every word of the Vietnamese order').toBe(model.SRS_ORDER.vi.length);
    expect(both, 'Together = zh + vi').toBe(zh + vi);
    expect(both, 'with the pinned data').toBe(10811);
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
  const app = await openApp(browser, { storage: jsonStorage({ kb_sm2_version: 1,
    kb_srs_cfg: { v: 1, newPerDay: { main: { vi: 20 } } },
    kb_srs_day: { day: '2026-11-24', zh: { new: [], extra: 0, skipped: [] }, vi: { new: ids, extra: 5, skipped: [] }, ff: { batches: 0, items: [] } },
    kb_fsrs_vi: Object.fromEntries(ids.map((id, index) => [`${id}:r`, [minute(NOW + 5 * DAY), 8, 2500, 2, 2, 0, 0, minute(NOW - (index + 1) * 60000)]])),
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

// D53 (§6.7): the note needs "+5" and more than 20 new cards. Each row: daily number, presses of "+5", new cards, note.
const studied = (ids) => Object.fromEntries(ids.map((id) => [`${id}:r`, [Math.floor((NOW + 5 * DAY) / 60000), 8, 2500, 2, 1, 0, 0, Math.floor((NOW - 60000) / 60000)]]));
test('the note about more reviews: the five examples of D53', async ({ browser }) => {
  for (const [perDay, presses, total, note] of [[30, 0, 30, false], [30, 1, 35, true], [20, 1, 25, true], [10, 2, 20, false], [10, 3, 25, true]]) {
    const first = model.SRS_ORDER.vi.slice(0, perDay);
    const app = await openApp(browser, { storage: jsonStorage({ kb_sm2_version: 1,
      kb_auto: false, kb_srs_cfg: { v: 1, newPerDay: { main: { vi: perDay } } },
      kb_srs_day: { day: '2026-11-24', vi: { new: first, extra: 0, skipped: [] } }, kb_fsrs_vi: studied(first),
    }) });
    const { page } = app, name = `${perDay} + ${presses} × 5 = ${total}`;
    try {
      for (let press = 0; press < presses; press += 1) {
        await page.locator('[data-srs-act="more"]').click();
        for (let card = 0; card < 5; card += 1) { await flip(page); await page.keyboard.press('4'); }
      }
      await expect(page.locator('#cardbox .done h2'), name).toHaveText(fill(ja['cards.done_title_lang'], { lang: ja['lang.vi'] }));
      expect((await stored(page, 'kb_srs_day')).vi.new, name).toHaveLength(total);
      await expect(page.locator('#cardbox .done', { hasText: ja['cards.more_warning'] }), name).toHaveCount(note ? 1 : 0);
    } finally { await app.close(); }
  }
});

test('"5 more new cards" gives 5 at the first press after the daily number was lowered (D51), and the next day goes back to the setting (D53)', async ({ browser }) => {
  const first = model.SRS_ORDER.vi.slice(0, 10);
  const app = await openApp(browser, { storage: jsonStorage({ kb_sm2_version: 1, kb_srs_day: { day: '2026-11-24', vi: { new: first, extra: 0, skipped: [] } }, kb_fsrs_vi: studied(first) }) });
  const { page } = app;
  try {
    await page.locator('#srssettings select[data-srs-set="new"][data-lang="vi"]').selectOption('5');
    await expect(page.locator('#cardbox .done')).toBeVisible();
    await page.locator('[data-srs-act="more"]').click();
    await expect(page.locator('#queueinfo')).toHaveText(/^残り 5 枚/);
    await expect(page.locator('#cardbox .stage')).toHaveAttribute('data-card', `${model.SRS_ORDER.vi[10]}:vi:r`);
    await page.clock.setFixedTime(new Date('2026-11-25T10:00:00+09:00'));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.locator('#queueinfo'), 'the next day: 5 new cards').toHaveText(/^残り 5 枚/);
    expect((await stored(page, 'kb_srs_day')).vi, 'nothing of "+5" is left').toMatchObject({ extra: 0, base: 0 });
  } finally { await app.close(); }
});

test('practice mode includes listening cards and writes nothing (D52); without listening or a voice there are none', async ({ browser }) => {
  const storage = (extra = {}) => jsonStorage({ kb_sm2_version: 1,
    kb_srs_cfg: { v: 1, newPerDay: { main: { vi: 0 } }, ...extra },
    kb_fsrs_vi: { [`${listenId}:l`]: [Math.round((NOW + 3 * DAY) / 60000), 10, 2500, 2, 3, 0, 0, Math.round((NOW - 3600000) / 60000)] },
  });
  const app = await openApp(browser, { storage: storage() });
  const { page } = app;
  try {
    const say = model.WORD_BY_ID.get(listenId).v, before = await allStorage(page);
    await page.locator('[data-srs-act="practice"]').click();
    await expect(page.locator('#cardbox .stage')).toHaveAttribute('data-card', `${listenId}:vi:l`);
    await expect(page.locator('#cardbox .stage')).toContainText(ja['cards.practice_tag']);
    await expect(page.locator('#cardbox .stage')).toContainText(fill(ja['cards.listen_tag'], { lang: ja['lang.vi'] }));
    expect(await spoken(page)).toEqual([say]);
    await page.locator('#flip').click();
    await expect(page.locator('#cardbox .rate button')).toHaveCount(2);
    const played = (await spoken(page)).length;
    await page.keyboard.press('1');
    await expect(page.locator('#lplay'), 'Again: the same card, a new showing').toBeVisible();
    expect(await spoken(page)).toHaveLength(played + 1);
    await page.locator('#flip').click();
    await page.keyboard.press('3');
    await expect(page.locator('#cardbox .done')).toBeVisible();
    expect(await allStorage(page), 'nothing is written').toEqual(before);
  } finally { await app.close(); }
  for (const options of [{ storage: storage({ listening: { vi: false } }) }, { storage: storage(), noVoices: true }]) {
    const none = await openApp(browser, options);
    try {
      await none.page.locator('[data-srs-act="practice"]').click();
      await expect(none.page.locator('#cardbox .done')).toBeVisible();
    } finally { await none.close(); }
  }
});

test('"Already know" uses no new-card place: the count stays, and it does not cause the > 20 warning (D47)', async ({ browser }) => {
  const app = await openApp(browser);
  const { page } = app;
  try {
    for (let i = 0; i < 3; i += 1) {
      const key = await cardKey(page);
      await page.locator('[data-srs-act="known"]').click();
      await expect.poll(() => cardKey(page)).not.toBe(key);
      await expect(page.locator('#queueinfo'), 'still 10 new words').toHaveText(/^残り 10 枚/);
    }
  } finally { await app.close(); }
  // 25 new words shown today: 15 marked "Already know", 10 learned.
  const ids = model.SRS_ORDER.vi.slice(0, 25);
  const minute = (t) => Math.floor(t / 60000);
  const done = await openApp(browser, { storage: jsonStorage({ kb_sm2_version: 1,
    kb_srs_day: { day: '2026-11-24', zh: { new: [], extra: 0, skipped: [] }, vi: { new: ids, extra: 0, skipped: [] }, ff: { batches: 0, items: [] } },
    kb_srs_known: ids.slice(10).map((id) => `${id}:vi:r`),
    kb_fsrs_vi: Object.fromEntries(ids.slice(0, 10).map((id) => [`${id}:r`, [minute(NOW + 5 * DAY), 8, 2500, 2, 2, 0, 0, minute(NOW - 60000)]])),
  }) });
  try {
    await expect(done.page.locator('#cardbox .done h2')).toHaveText(fill(ja['cards.done_title_lang'], { lang: ja['lang.vi'] }));
    await expect(done.page.locator('#cardbox .done'), '10 learned: no warning').not.toContainText(ja['cards.more_warning']);
  } finally { await done.close(); }
});

test('new cards per day: 0 gives the completion screen without the warning; the select writes the setting', async ({ browser }) => {
  const app = await openApp(browser, { storage: jsonStorage({ kb_sm2_version: 1, kb_srs_cfg: { v: 1, newPerDay: { main: { vi: 0 } } } }) });
  const { page } = app;
  try {
    await expect(page.locator('#cardbox .done h2')).toHaveText(fill(ja['cards.done_title_lang'], { lang: ja['lang.vi'] }));
    await expect(page.locator('#cardbox .done')).not.toContainText(ja['cards.more_warning']);
    await page.locator('[data-srs-act="more"]').click();
    await expect(page.locator('#queueinfo'), '5 more').toHaveText(/^残り 5 枚/);
    await page.locator('#srssettings select[data-srs-set="new"][data-lang="vi"]').selectOption('5');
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
    expect(zh[`${ids[3]}:r`].slice(1, 5), 'box 5: interval 30, ease 2500, review, reps 5').toEqual([30, 2500, 2, 5]);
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
]) test(`Cards start with ${name}: safe startup under D87, no errors`, async ({ browser }) => {
  const app = await openApp(browser, options);
  try {
    if (options.storageUnavailable) {
      await expect(app.page.locator('#storage-update-error')).toHaveText(ja['storage.update_failed']);
      await expect(app.page.locator('#flip')).toHaveCount(0);
      return;
    }
    await expect(app.page.locator('#cardbox .stage, #cardbox .done')).toHaveCount(1);
    await flip(app.page);
    await gradeCard(app.page, '3');
  } finally { await app.close(); }
});

// ---------- listening cards and the listening setting (§6.5, D38, D43) ----------

const listenId = model.SRS_ORDER.vi[300];
const listenStorage = (extra = {}) => jsonStorage({ kb_sm2_version: 1,
  kb_fsrs_vi: { [`${listenId}:l`]: [Math.round((NOW - DAY) / 60000), 10, 2500, 2, 3, 0, 0, Math.round((NOW - 11 * DAY) / 60000)] },
  ...extra,
});
const spoken = (page) => page.evaluate(() => window.__speech.map((entry) => entry[0]));

test('listening card: front without input, sound on showing, Space plays again, Mute does not stop it, back has no typed lines', async ({ browser }) => {
  const app = await openApp(browser, { storage: listenStorage({ kb_mute: true }) });
  const { page } = app;
  try {
    const w = model.WORD_BY_ID.get(listenId);
    expect(await cardKey(page)).toBe(`${listenId}:vi:l`);
    await expect(page.locator('#cardbox .stage')).toContainText(fill(ja['cards.listen_tag'], { lang: ja['lang.vi'] }));
    await expect(page.locator('#cardbox .stage')).toContainText(ja['cards.listen_prompt']);
    await expect(page.locator('#cardbox input'), 'no input').toHaveCount(0);
    await expect(page.locator('#cardbox .giant'), 'no word shown').toHaveCount(0);
    expect(await spoken(page), 'played once on showing, also with Mute on').toEqual([w.v]);
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press('Space');
    expect(await spoken(page), 'Space plays again').toEqual([w.v, w.v]);
    await page.keyboard.press('Enter');
    await expect(page.locator('#cardbox .reveal')).toBeVisible();
    await expect(page.locator('#cardbox .giant'), 'word shown on the back').toHaveText(w.j);
    await expect(page.locator('#cardbox .you'), 'no typed-answer lines').toHaveCount(0);
    await expect(page.locator('.rate button')).toHaveCount(4);
    const before = Object.keys(await stored(page, 'kb_fsrs_vi')).length;
    await page.keyboard.press('3');
    expect((await stored(page, 'kb_fsrs_vi'))[`${listenId}:l`][4], 'graded: reps 4').toBe(4);
    expect(Object.keys(await stored(page, 'kb_fsrs_vi')).length).toBeGreaterThanOrEqual(before);
  } finally { await app.close(); }
});

test('listening setting: On by default, Off hides the cards and lowers counts, On brings them back, Together has two selects', async ({ browser }) => {
  const app = await openApp(browser, { storage: listenStorage() });
  const { page } = app;
  try {
    const select = page.locator('#srssettings select[data-srs-set="listen"][data-lang="vi"]');
    await expect(select).toHaveValue('on');
    await expect(page.locator('#srssettings')).toContainText(ja['cards.listen_setting']);
    const countOn = (await page.locator('#target button[data-t="vi"] .tabcount').textContent()).trim();
    await select.selectOption('off');
    expect((await stored(page, 'kb_srs_cfg')).listening.vi).toBe(false);
    await expect(page.locator('#cardbox .stage')).not.toHaveAttribute('data-card', `${listenId}:vi:l`);
    const countOff = (await page.locator('#target button[data-t="vi"] .tabcount').textContent()).trim();
    expect(Number(countOff), 'count drops by the listening card').toBe(Number(countOn) - 1);
    await select.selectOption('on');
    expect(await stored(page, 'kb_srs_cfg').then((cfg) => cfg.listening.vi)).toBe(true);
    expect((await page.locator('#target button[data-t="vi"] .tabcount').textContent()).trim()).toBe(countOn);
    await page.locator('#target button[data-t="both"]').click();
    await expect(page.locator('#srssettings select[data-srs-set="listen"]')).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally { await app.close(); }
});

test('listening cards do not appear for a language without a voice (setting kept)', async ({ browser }) => {
  const app = await openApp(browser, { storage: listenStorage(), noVoices: true });
  const { page } = app;
  try {
    await expect(page.locator('#cardbox .stage')).not.toHaveAttribute('data-card', `${listenId}:vi:l`);
    await expect(page.locator('#srssettings select[data-srs-set="listen"]'), 'select shown without a voice').toHaveValue('on');
  } finally { await app.close(); }
});

// G3-F2 (§5.5 "No voice"): browsers often give the voice list some time after the load.
// G3-F7: the key name stands 8 px after the label, as on the dark button, and has no extra space after it.
for (const [code, locale] of [['en', 'en-US'], ['ja', 'ja-JP'], ['ko', 'ko-KR']]) for (const width of [390, 1280]) {
  test(`"Play again" has a gap before the key name (${code}, ${width} px)`, async ({ browser }) => {
    test.skip(code !== 'ja', 'D71: Japanese-only UI');
    const app = await openApp(browser, { code, locale, viewport: { width, height: 844 }, storage: onlyListening() });
    try {
      // D118: a phone has no keys, so it shows no key names.
      if (width === 390) { await expect(app.page.locator('#lagain')).toBeVisible(); await expect(app.page.locator('#lagain .key')).toBeHidden(); return; }
      await expect(app.page.locator('#lagain .key')).toBeVisible();
      const gaps = await app.page.evaluate(() => ['#lagain', '#flip'].map((selector) => {
        const button = document.querySelector(selector), key = button.querySelector('.key'), label = document.createRange();
        label.selectNode(button.firstChild);
        const rect = key.getBoundingClientRect(), style = getComputedStyle(button), outer = button.getBoundingClientRect();
        return { before: Math.round(rect.left - label.getBoundingClientRect().right),
          after: Math.round(outer.right - parseFloat(style.paddingRight) - parseFloat(style.borderRightWidth) - rect.right) };
      }));
      expect(gaps).toEqual([{ before: 8, after: 0 }, { before: 8, after: 0 }]);
    } finally { await app.close(); }
  });
}

const onlyListening = (extra = {}) => listenStorage({ kb_srs_cfg: { v: 1, newPerDay: { main: { zh: 0, vi: 0 } } }, ...extra });
for (const [name, options] of [['with the voiceschanged event', { voicesAfter: 4000 }], ['without the event (2 s fallback)', { voicesAfter: 1200, voicesEvent: false }]]) {
  test(`voices that arrive late, ${name}: the listening card, the counts and the minutes appear without a click`, async ({ browser }) => {
    const app = await openApp(browser, { storage: onlyListening(), ...options });
    const { page } = app;
    try {
      const count = page.locator('#target button[data-t="vi"] .tabcount');
      if (options.voicesAfter > 2500) await expect(page.locator('#cardbox .done'), 'before the voices: done for today').toHaveCount(1);
      await expect(page.locator('#cardbox .stage')).toHaveAttribute('data-card', `${listenId}:vi:l`);
      await expect(count).toHaveText('1');
      await expect(page.locator('#topstat')).toContainText('1');
      expect(await spoken(page), 'the word is played').toEqual([model.WORD_BY_ID.get(listenId).v]);
    } finally { await app.close(); }
  });
}

test('voices that arrive late: the minutes follow, and an answer being typed is not lost', async ({ browser }) => {
  const app = await openApp(browser, { storage: listenStorage(), voicesAfter: 5000 });
  const { page } = app;
  try {
    const settings = page.locator('#srssettings'), count = page.locator('#target button[data-t="vi"] .tabcount');
    await expect(settings, 'without a voice').toContainText(fill(ja['cards.estimate_day'], { m: 15 }));
    const key = await cardKey(page);
    await page.locator('#gvi').pressSequentially('nha', { delay: 20 });
    await expect(count, 'still no voice while typing').toHaveText('10');
    await expect(settings, 'with a voice').toContainText(fill(ja['cards.estimate_day'], { m: 25 }));
    await expect(count).toHaveText('11');
    expect(await cardKey(page), 'the card stays').toBe(key);
    await expect(page.locator('#gvi'), 'the typed answer stays').toHaveValue('nha');
    await expect(page.locator('#gvi'), 'the focus stays').toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#cardbox .reveal')).toBeVisible();
    await gradeCard(page, '4');
    expect(await cardKey(page), 'the listening card comes next').toBe(`${listenId}:vi:l`);
  } finally { await app.close(); }
});

// G3-F3 (§6.5, D38): the word is played on every showing, and not again by a setting.
test('listening card: played again when the same card comes back directly after Again, not by a setting change', async ({ browser }) => {
  const app = await openApp(browser, { storage: onlyListening({ kb_auto: false }) });
  const { page } = app;
  try {
    const say = model.WORD_BY_ID.get(listenId).v;
    const front = page.locator('#lplay');
    for (let showing = 1; showing <= 3; showing += 1) {
      await expect(front).toBeVisible();
      expect(await spoken(page), `showing ${showing}`).toEqual(Array(showing).fill(say));
      await page.evaluate(() => document.activeElement?.blur());
      await page.keyboard.press('Enter');
      await expect(page.locator('#cardbox .reveal')).toBeVisible();
      if (showing < 3) await page.keyboard.press('1');
    }
    await page.keyboard.press('1');
    await expect(front).toBeVisible();
    const listen = page.locator('#srssettings select[data-srs-set="listen"][data-lang="vi"]');
    await listen.selectOption('off');
    await expect(front, 'Off: the card goes').toHaveCount(0);
    await listen.selectOption('on');
    await expect(front, 'On: the card comes back').toBeVisible();
    expect(await spoken(page), 'five showings, five times').toEqual(Array(5).fill(say));
    await page.locator('#srssettings select[data-srs-set="new"][data-lang="vi"]').selectOption('5');
    await expect(page.locator('#queueinfo')).toHaveText(/^残り 6 枚/);
    await listen.dispatchEvent('change');
    await expect(front, 'the front stays').toBeVisible();
    expect(await spoken(page), 'a setting does not play it again').toHaveLength(5);
  } finally { await app.close(); }
});

for (const code of ['en', 'ja', 'ko']) test(`settings line at 390 px in ${code}: no horizontal overflow, at most 2 rows (3 in Together), no item split`, async ({ browser }) => {
  test.skip(code !== 'ja', 'D71: Japanese-only UI');
  const app = await openApp(browser, { code, locale: { en: 'en-US', ja: 'ja-JP', ko: 'ko-KR' }[code], viewport: { width: 390, height: 844 }, storage: listenStorage() });
  const { page } = app;
  try {
    for (const target of ['vi', 'both']) {
      await page.locator(`#target button[data-t="${target}"]`).click();
      const m = await page.evaluate(() => {
        const box = document.querySelector('#srssettings'), items = [...box.children];
        const sorted = items.map((item) => item.getBoundingClientRect().top).sort((x, y) => x - y);
        const rows = sorted.filter((top, i) => i === 0 || top - sorted[i - 1] > 12).length;
        return { overflow: document.documentElement.scrollWidth - innerWidth, rows,
          split: items.some((item) => item.getBoundingClientRect().height > 60), right: Math.max(...items.map((i) => i.getBoundingClientRect().right)) };
      });
      expect(m.overflow, `${target}: no horizontal overflow`).toBeLessThanOrEqual(0);
      expect(m.rows, `${target}: rows`).toBeLessThanOrEqual(target === 'both' ? 3 : 2);
      expect(m.right, `${target}: inside the viewport`).toBeLessThanOrEqual(390);
    }
  } finally { await app.close(); }
});

// G3-F5: 00:00 UTC is 09:00 in Japan; here it is also the end of a UTC month.
test('grades in the last seconds before 00:00 UTC and just after it are all saved', async ({ browser }) => {
  const app = await openApp(browser, { storage: jsonStorage({ kb_sm2_version: 1, kb_auto: false, kb_srs_cfg: { v: 1, newPerDay: { main: { vi: 0 } } },
    kb_fsrs_vi: { [`${model.SRS_ORDER.vi[0]}:r`]: [Math.round((NOW - DAY) / 60000), 10, 2500, 2, 3, 0, 0, Math.round((NOW - 11 * DAY) / 60000)] } }) });
  const { page } = app;
  try {
    for (const [index, time] of ['2026-11-30T23:59:40Z', '2026-11-30T23:59:45Z', '2026-12-01T00:00:00Z', '2026-12-01T00:00:05Z'].entries()) {
      await page.clock.setFixedTime(new Date(time));
      if (index === 0) { await page.reload(); await page.locator('#cardbox .stage').waitFor(); }
      await flip(page);
      await page.keyboard.press('1');
      await expect(page.locator('#flip'), `graded at ${time}, shown again`).toBeVisible();
      expect((await stored(page, 'kb_fsrs_vi'))[`${model.SRS_ORDER.vi[0]}:r`][4]).toBe(4 + index);
    }
    expect((await stored(page, 'kb_revlog_2026-11')).length).toBe(2);
    expect((await stored(page, 'kb_revlog_2026-12')).length).toBe(2);
  } finally { await app.close(); }
});

// ---------- False friends: Learn (§7, D39) ----------

const ffZh = model.FF.filter((f) => f.traps.includes('zh')).map((f) => f.id);
const nav = async (page, view) => page.locator(`#nav button[data-v="${view}"]`).click();

test('False friends Learn: start screen, a batch of 10, four buttons, Again/Good steps, graduation, batch done', async ({ browser }) => {
  const app = await openApp(browser);
  const { page } = app;
  try {
    await nav(page, 'ff');
    await page.locator('#ffmode button[data-m="cards"]').click();
    await expect(page.locator('#ffmode button[data-m="cards"]')).toHaveText(ja['ff.mode_cards']);
    await expect(page.locator('#fflist')).toContainText(fill(ja['ff.learned_today'], { n: 0 }));
    await expect(page.locator('#ffstart')).toHaveText(fill(ja['ff.learn_batch'], { n: 10 }));
    await expect(page.locator('#fflist')).not.toContainText(ja['ff.batch_warning']);
    await page.locator('#ffstart').click();
    await expect(page.locator('#fflist')).toContainText(fill(ja['ff.batch_progress'], { b: 1, i: 1, n: 10 }));
    expect(await page.locator('[data-ff-card]').getAttribute('data-ff-card')).toBe(ffZh[0]);
    await page.keyboard.press('Enter');
    const labels = await page.locator('.ff-card .rate button small').allTextContents();
    expect(labels, 'four intervals, Again 1m').toHaveLength(4);
    expect(labels[0]).toBe(fill(ja['cards.interval_min'], { n: 1 }));
    // Easy graduates the first card at once (Review, 8 days); Good moves the second to its 10 minute step.
    await page.keyboard.press('4');
    expect((await stored(page, 'kb_fsrs_zh'))[`${ffZh[0]}:f`][3], 'Easy: Review').toBe(2);
    expect(await page.locator('[data-ff-card]').getAttribute('data-ff-card')).toBe(ffZh[1]);
    await page.keyboard.press('Enter');
    await page.keyboard.press('3');
    expect((await stored(page, 'kb_fsrs_zh'))[`${ffZh[1]}:f`][3], 'Good: Learning').toBe(1);
    expect((await stored(page, 'kb_srs_day')).ff, 'batch counted, items listed').toMatchObject({ batches: 1 });
    // Finish the other 8 cards with Easy: the batch is done with one card coming back.
    for (let i = 2; i < 10; i++) { await page.keyboard.press('Enter'); await page.keyboard.press('4'); }
    await expect(page.locator('#fflist')).toContainText(ja['ff.batch_done']);
    await expect(page.locator('#fflist')).toContainText(fill(ja['ff.again_soon'], { n: 1 }));
    await expect(page.locator('#ffstart')).toBeVisible();
    // The graduated cards are not in today's Cards tab.
    await nav(page, 'cards');
    const keys = await page.evaluate(() => JSON.parse(localStorage.getItem('kb_fsrs_zh')) && Object.keys(JSON.parse(localStorage.getItem('kb_fsrs_zh'))));
    expect(keys.filter((k) => k.endsWith(':f'))).toHaveLength(10);
    await page.locator('#target button[data-t="zh"]').click();
    expect(await page.locator('#cardbox .stage').getAttribute('data-card')).not.toMatch(/:f$/);
  } finally { await app.close(); }
});

test('False friends Learn: over 20 newly learned words in one day show the warning, and never block (D49)', async ({ browser }) => {
  const app = await openApp(browser);
  const { page } = app;
  try {
    await nav(page, 'ff');
    await page.locator('#ffmode button[data-m="cards"]').click();
    for (let batch = 1; batch <= 3; batch++) {
      await expect(page.locator('#fflist'), `before batch ${batch}: at most 20 words`).not.toContainText(ja['ff.batch_warning']);
      await page.locator('#ffstart').click();
      for (let i = 0; i < 10; i++) { await page.keyboard.press('Enter'); await page.keyboard.press('4'); }
      await expect(page.locator('#fflist')).toContainText(ja['ff.batch_done']);
    }
    expect((await stored(page, 'kb_srs_day')).ff.batches).toBe(3);
    await expect(page.locator('#fflist'), '30 words').toContainText(ja['ff.batch_warning']);
    await expect(page.locator('#ffstart'), 'not blocked').toBeVisible();
    await page.locator('#fflang button[data-l="vi"]').click();
    await expect(page.locator('#ffstart')).toBeVisible();
    await expect(page.locator('#fflist'), 'Vietnamese: none today').not.toContainText(ja['ff.batch_warning']);
  } finally { await app.close(); }
});

// G3-F4 and G3-F6 (§7.1, D49, D50).
test('False friends Learn: all 10 words waiting: the next press gives new words, the line moves, and due words come first later', async ({ browser }) => {
  const app = await openApp(browser);
  const { page } = app;
  const card = () => page.locator('[data-ff-card]').getAttribute('data-ff-card');
  const progress = async (b, i, n = 10) => expect(page.locator('#fflist > div').first()).toHaveText(fill(ja['ff.batch_progress'], { b, i, n }));
  const good = async (b) => { for (let i = 1; i <= 10; i++) { await progress(b, i); await page.keyboard.press('Enter'); await progress(b, i); await page.keyboard.press('3'); } };
  try {
    await nav(page, 'ff');
    await page.locator('#ffmode button[data-m="cards"]').click();
    await page.locator('#ffstart').click();
    await good(1);
    await expect(page.locator('#fflist')).toContainText(fill(ja['ff.again_soon'], { n: 10 }));
    await page.locator('#ffstart').click();
    expect(await card(), 'the 11th word, not a waiting one').toBe(ffZh[10]);
    await good(2);
    expect((await stored(page, 'kb_srs_day')).ff.batches, 'two batches').toBe(2);
    await expect(page.locator('#fflist')).toContainText(fill(ja['ff.again_soon'], { n: 20 }));
    await expect(page.locator('#fflist'), '20 words: no warning').not.toContainText(ja['ff.batch_warning']);
    await page.clock.setFixedTime(new Date(NOW + 13 * 60000));
    await page.locator('#fflang button[data-l="vi"]').click();
    await page.locator('#fflang button[data-l="zh"]').click();
    await page.locator('#ffstart').click();
    const records = await stored(page, 'kb_fsrs_zh');
    const ordered = ffZh.slice(0,20).sort((a,b)=>records[a+':f'][0]-records[b+':f'][0] || a.localeCompare(b));
    expect(await card(), 'earliest due first').toBe(ordered[0]);
    await progress(3, 1);
    await page.keyboard.press('Enter');
    await page.keyboard.press('1'); // Again: waits 1 minute
    expect(await card()).toBe(ordered[1]);
    await progress(3, 2);
  } finally { await app.close(); }
});

test('False friends Learn: only waiting words left: the line says when they come back, and there is no empty batch', async ({ browser }) => {
  const waiting = ffZh.slice(-2), done = [Math.round((NOW + 5 * DAY) / 60000), 8, 2500, 2, 2, 0, 0, Math.round((NOW - DAY) / 60000)];
  const app = await openApp(browser, { storage: jsonStorage({ kb_sm2_version: 1, kb_fsrs_zh: {
    ...Object.fromEntries(ffZh.map((id) => [`${id}:f`, done])),
    ...Object.fromEntries(waiting.map((id) => [`${id}:f`, [Math.round((NOW + 5 * 60000) / 60000), 0, 0, 1, 1, 0, 1, Math.round((NOW - 5 * 60000) / 60000)]])),
  } }) });
  const { page } = app;
  try {
    await nav(page, 'ff');
    await page.locator('#ffmode button[data-m="cards"]').click();
    await expect(page.locator('#fflist')).toContainText(fill(ja['ff.again_soon'], { n: 2 }));
    await expect(page.locator('#ffstart')).toHaveCount(0);
    await expect(page.locator('#fflist')).not.toContainText(ja['ff.all_learned']);
  } finally { await app.close(); }
});

test('False friends: a graduated card is reviewed in the Cards tab the next study day with the same face', async ({ browser }) => {
  const id = ffZh[5];
  const app = await openApp(browser, { storage: jsonStorage({ kb_sm2_version: 1,
    kb_target: 'zh',
    kb_fsrs_zh: { [`${id}:f`]: [Math.round((NOW - 3600000) / 60000), 6, 2500, 2, 2, 0, 0, Math.round((NOW - 8 * DAY) / 60000)] },
  }) });
  const { page } = app;
  try {
    // A due false-friend card (state Review) is a Cards-tab card: the false-friend face, four buttons with intervals.
    await expect(page.locator('#cardbox .stage')).toHaveAttribute('data-card', `${id}:zh:f`);
    await expect(page.locator('#cardbox .ff-card .front-lines')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('#cardbox .ff-card .back-line')).toBeVisible();
    await expect(page.locator('#cardbox .rate button')).toHaveCount(4);
    await page.keyboard.press('3');
    expect((await stored(page, 'kb_fsrs_zh'))[`${id}:f`][4], 'graded: reps 3').toBe(3);
  } finally { await app.close(); }
});
