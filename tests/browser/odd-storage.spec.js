// G3-F1 and §14 item 8: damaged or unusual saved progress never stops the app (docs/STAGE3_SPEC.md §3.7, §3.8, §8).
import { test, expect } from '@playwright/test';
import { openApp, model, catalogs, jsonStorage, nav, views } from './lib/i18n.js';

const NOW = new Date('2026-11-24T10:00:00+09:00').getTime();
const DAY = 86400000, HOUR = 3600000;
const IV = [0, 1, 3, 7, 14, 30];
const stored = (page, key) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);
const cardOrDone = (page) => page.locator('#cardbox .stage, #cardbox .done');

// Forty Chinese records as app v2's rate() writes them, one with the `due: 0` of "Again" on the last card, and three damaged ones.
const ids = model.SRS_ORDER.zh.slice(0, 40);
const zero = ids[11];
function v2Store() {
  const srs = Object.fromEntries(ids.map((id, i) => {
    const box = i % 6, graded = NOW - ((i * 7) % 45) * DAY - i * 1234567;
    return [id, { box, due: box === 0 ? graded + 60000 : graded + IV[box] * DAY - HOUR }];
  }));
  srs[zero] = { box: 0, due: 0 };
  return srs;
}
const damaged = { [model.SRS_ORDER.zh[50]]: null, [model.SRS_ORDER.zh[51]]: { box: 'x', due: NOW }, [model.SRS_ORDER.zh[52]]: { box: 7 } };

test('G3-F1: an app v2 store with `due: 0` starts, shows the Cards tab and keeps every good record', async ({ browser }) => {
  const app = await openApp(browser, { query: '#owner', storage: jsonStorage({
    kb_srs: { ...v2Store(), ...damaged }, kb_target: 'zh', kb_newtoday: { date: '2026-11-24', ids: [zero] }, kb_rules: { k: ['国'] }, kb_custom: [],
  }) });
  const { page } = app;
  try {
    await expect(page.locator('#cardbox .stage'), 'a card is shown').toHaveCount(1);
    await expect(page.locator('#topstat')).not.toBeEmpty();
    expect((await stored(page, 'kb_srs_meta')).migratedFrom).toBe('kb_srs');
    const zh = await stored(page, 'kb_fsrs_zh');
    expect(Object.keys(zh).sort(), 'all 40 good records migrated, the 3 damaged ones skipped').toEqual(ids.map((id) => `${id}:r`).sort());
    expect(zh[`${zero}:r`][0] * 60000, 'due 0 means due now').toBe(NOW);
    await expect(page.locator('#owner-panel'), 'the owner panel counts the skipped records').toContainText('kb_srs has 43 records, 3 skipped');
    // Reload: no second migration, and the card can be graded.
    await page.reload();
    await cardOrDone(page).waitFor();
    const key = await page.locator('#cardbox .stage').getAttribute('data-card');
    await page.locator('#flip').click();
    await page.locator('#cardbox .rate button[data-r="2"]').click();
    const [id, , type] = key.split(':');
    expect((await stored(page, 'kb_fsrs_zh'))[`${id}:${type}`], 'the grade is saved').not.toEqual(zh[`${id}:${type}`]);
    for (const view of views) await nav(page, view);
  } finally { await app.close(); }
});

const KEYS = [
  'kb_srs', 'kb_target', 'kb_newtoday', 'kb_custom', 'kb_rules', 'kb_ruletest', 'kb_ex_open', 'kb_ffcard', 'kb_read', 'kb_unknown', 'kb_glyphquiz', 'kb_glyph',
  'kb_mute', 'kb_auto', 'kb_lang', 'kb_fsrs_zh', 'kb_fsrs_vi', 'kb_revkeys', 'kb_revlog_2026-11', 'kb_srs_known', 'kb_srs_day', 'kb_srs_cfg', 'kb_srs_ui', 'kb_srs_meta', 'kb_srs_undo',
];
const VALUES = { null: 'null', number: '7', text: '"x"', list: '[null,1,"x",[],{}]', object: '{"a":null,"k":5,"vi":5,"zh":"x","ff":[]}', broken: '{bad' };
for (const [name, value] of Object.entries(VALUES)) {
  test(`G3-F1: every stored key = ${name}: the app starts, every tab opens and a card can be graded`, async ({ browser }) => {
    const app = await openApp(browser, { query: '#owner', storage: Object.fromEntries(KEYS.map((key) => [key, value])) });
    const { page } = app;
    try {
      await expect(cardOrDone(page)).toHaveCount(1);
      await page.locator('#flip').click();
      await page.locator('#cardbox .rate button[data-r="2"]').click();
      expect(Object.keys(await stored(page, 'kb_fsrs_vi')), 'the grade is saved').toHaveLength(1);
      for (const view of views) await nav(page, view);
      await nav(page, 'rules');
      await page.keyboard.press('1');
      await nav(page, 'ff');
      await page.locator('#ffmode button[data-m="cards"]').click();
      await page.locator('#ffstart').click();
      await expect(page.locator('[data-ff-card]')).toBeVisible();
      await expect(page.locator('#owner-panel')).toContainText('Migration from app v2');
    } finally { await app.close(); }
  });
}

test('§14 item 8: storage guard in the browser: above 4.0 M characters a grade removes the oldest log month and keeps the cards', async ({ browser }) => {
  const id = model.SRS_ORDER.vi[0];
  const month = (entries) => JSON.stringify(Array.from({ length: entries }, (_, i) => [i % 2000000, i % 2000, 3, 10]));
  const storage = {
    ...jsonStorage({ kb_sm2_version:1, kb_fsrs_vi: { [`${id}:r`]: [Math.round((NOW - HOUR) / 60000), 10, 2500, 2, 3, 0, 0, Math.round((NOW - 11 * DAY) / 60000)] }, kb_revkeys: Array.from({ length: 2000 }, (_, i) => `x${i}:vi:r`) }),
    'kb_revlog_2026-08': month(60000), 'kb_revlog_2026-09': month(60000), 'kb_revlog_2026-10': month(60000), 'kb_revlog_2026-11': month(60000),
  };
  const app = await openApp(browser, { storage });
  const { page } = app;
  const size = () => page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith('kb_')).reduce((sum, key) => sum + key.length + localStorage.getItem(key).length, 0));
  try {
    expect(await size(), 'the prepared history is over the limit').toBeGreaterThan(4_000_000);
    await expect(page.locator('#cardbox .stage')).toHaveAttribute('data-card', `${id}:vi:r`);
    await page.locator('#flip').click();
    await page.locator('#cardbox .rate button[data-r="2"]').click();
    expect(await size(), 'under the target').toBeLessThanOrEqual(3_500_000);
    const months = await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith('kb_revlog_')).sort());
    expect(months, 'the oldest months go, the current and the previous one stay').toEqual(expect.arrayContaining(['kb_revlog_2026-10', 'kb_revlog_2026-11']));
    expect(months).not.toContain('kb_revlog_2026-08');
    expect((await stored(page, 'kb_fsrs_vi'))[`${id}:r`][4], 'the card is kept and graded').toBe(4);
    expect((await stored(page, 'kb_revlog_2026-11')), 'the grade is logged').toHaveLength(60001);
  } finally { await app.close(); }
});
