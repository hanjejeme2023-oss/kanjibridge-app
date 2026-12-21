import { test, expect } from '@playwright/test';
import { openApp, model, jsonStorage } from './lib/i18n.js';

test('SM-2 buttons, undo, custom steps, validation, persistence and reset on mobile', async ({browser})=>{
  const app = await openApp(browser,{viewport:{width:375,height:667}});
  const {page} = app;
  const open = () => page.locator('#open-deck').click();
  const steps = page.locator('[name=learningSteps]');
  const save = () => page.locator('#deck-options [type=submit]').click();
  const labels = page.locator('#cardbox .rate small');
  try {
    await expect(page.locator('#open-deck')).toHaveAccessibleName('復習の設定（Anki と同じ）');
    await page.locator('#target [data-t="both"]').click();
    const button = page.locator('#open-deck');
    const estimate = page.locator('#srssettings span').filter({hasText:'1日約'});
    await expect(estimate.locator('#open-deck')).toBeVisible();
    expect((await button.boundingBox()).x + (await button.boundingBox()).width).toBeLessThanOrEqual(375);
    await page.locator('#target [data-t="vi"]').click();
    await page.locator('#flip').click();
    await expect(labels).toHaveText(['1分後','6分後','10分後',/^[345]日後$/]);
    const before = await labels.allTextContents();
    await page.locator('#cardbox [data-r="2"]').click();
    await page.locator('#undo-cards').click();
    await expect(labels).toHaveText(before);
    await open();
    expect(await page.locator('#deck-options').evaluate(d=>d.scrollWidth<=d.clientWidth)).toBe(true);
    await steps.fill('oops');
    await save();
    await expect(page.locator('#deck-options [role=alert]')).not.toBeEmpty();
    await steps.fill('2m 20m');
    await page.locator('[name=reviewLimit]').fill('50');
    await save();
    await expect(labels.nth(2)).toHaveText('20分後');
    await page.reload();
    await open();
    await expect(steps).toHaveValue('2m 20m');
    await expect(page.locator('[name=reviewLimit]')).toHaveValue('50');
    await page.locator('[data-reset]').click();
    await open();
    await expect(steps).toHaveValue('1m 10m');
    await expect(page.locator('[name=reviewLimit]')).toHaveValue('200');
  } finally {await app.close();}
});

test('first load replays saved FSRS logs, preserves a backup and shows a leech',async ({browser})=>{
  const id = model.SRS_ORDER.vi[0];
  const old = {[id+':r']:[29000000,2.3,5,2,17,8,0,28990000]};
  const rows = [4,...Array(8).fill([1,3]).flat()].map((grade,i)=>[36000+i*86400,0,grade,2]);
  const app = await openApp(browser,{storage:jsonStorage({
    kb_fsrs_vi:old,kb_revkeys:[id+':vi:r'],'kb_revlog_2026-10':rows,kb_srs_undo:{v:1,steps:[{}]}
  })});
  const {page} = app;
  try {
    await expect(page.locator('#cardbox .stage')).toContainText('リーチ');
    const value = k => page.evaluate(k=>JSON.parse(localStorage.getItem(k)),k);
    expect((await value('kb_legacyFsrs')).vi).toEqual(old);
    expect(await value('kb_sm2_version')).toBe(1);
    expect(await value('kb_srs_undo')).toBeNull();
    const converted = await value('kb_revlog_2026-10');
    expect(converted).toHaveLength(17);
    expect(converted[1].slice(2,5)).toEqual([1,2000,-600]);
    await page.locator('#open-deck').click();
    await expect(page.locator('#deck-options')).toContainText('リーチは 1 枚');
  } finally {await app.close();}
});
