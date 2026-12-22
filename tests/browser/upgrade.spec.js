import { test, expect } from '@playwright/test';
import { openApp } from './lib/i18n.js';

test('R1: corrupt FSRS cards are archived raw before grading and remain unchanged after reload', async ({ browser }) => {
  const storage = { kb_fsrs_vi: '{broken', kb_ffcard: '{"old":{"ok":2}}', kb_read: '["old"]' };
  const app = await openApp(browser, { storage });
  const { page } = app;
  const raw = key => page.evaluate(k => localStorage.getItem(k), key);
  try {
    const archive = await raw('kb_archive_fsrs');
    expect(archive).not.toBeNull();
    expect(JSON.parse(archive).values).toEqual(storage);
    for (const key of Object.keys(storage)) expect(await raw(key), key).toBeNull();
    expect(await raw('kb_sm2_version')).toBe('1');
    expect(await raw('kb_fsrs_archive_version')).toBe('1');
    await page.locator('#flip').click();
    await page.locator('#cardbox [data-r="3"]').click();
    const cards = await raw('kb_fsrs_vi');
    expect(Object.values(JSON.parse(cards))).toHaveLength(1);
    expect(Object.values(JSON.parse(cards))[0][4]).toBe(1);
    expect(await raw('kb_archive_fsrs')).toBe(archive);
    await page.reload();
    await expect(page.locator('#cardbox .stage')).toBeVisible();
    expect(await raw('kb_archive_fsrs')).toBe(archive);
    expect(await raw('kb_fsrs_vi')).toBe(cards);
    const logs = await page.evaluate(() => Object.keys(localStorage)
      .filter(key => key.startsWith('kb_revlog_')).flatMap(key => JSON.parse(localStorage.getItem(key))));
    expect(logs).toHaveLength(1);
  } finally { await app.close(); }
});
