import { test, expect } from '@playwright/test';
import { openApp, model, jsonStorage } from './lib/i18n.js';
import { defaults } from '../../src/app/srs/config.js';

test('SM-2 buttons, undo, custom steps, validation, persistence and reset on mobile', async ({browser})=>{
  const app = await openApp(browser,{viewport:{width:375,height:667}});
  const {page} = app;
  const open = () => page.locator('#open-deck').click();
  const steps = page.locator('[name=learningSteps]');
  const save = () => page.locator('#deck-options [type=submit]').click();
  const labels = page.locator('#cardbox .rate small');
  try {
    await page.locator('#toolbar-more').click(); // D118: the settings are folded on a phone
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
    await page.locator('#toolbar-more').click();
    await open();
    await expect(steps).toHaveValue('2m 20m');
    await expect(page.locator('[name=reviewLimit]')).toHaveValue('50');
    await page.locator('[data-reset]').click();
    await open();
    await expect(steps).toHaveValue('1m 10m');
    await expect(page.locator('[name=reviewLimit]')).toHaveValue('200');
  } finally {await app.close();}
});

const fsrsFixture = () => jsonStorage({
  kb_fsrs_vi: {[model.SRS_ORDER.vi[0]+':r']:[29967540,30,5.5,2,100,3,0,29924340]},
  kb_revkeys:[model.SRS_ORDER.vi[0]+':vi:r'], 'kb_revlog_2026-10':[[36000,0,3,2]],
  kb_srs_undo:{v:1,steps:[{}]},kb_srs_known:[model.SRS_ORDER.vi[0]+':vi:r'],
  kb_srs:{[model.SRS_ORDER.vi[0]]:{box:5,due:0}},kb_newtoday:{ids:['old']},kb_custom:['old'],
  kb_srs_day:{day:'2026-11-24',vi:{new:['old'],skipped:['old'],extra:5}},
  kb_srs_cfg:{v:1,newPerDay:{main:{vi:5,zh:15}},deck:{...defaults,reviewLimit:50}},kb_auto:false,kb_mute:true,
});
const value = (page,key) => page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);

test('first load archives FSRS format, starts empty SM-2 and retains settings',async ({browser})=>{
  const fixture = fsrsFixture();
  const app = await openApp(browser,{storage:fixture});
  const {page} = app;
  try {
    const archive = await value(page,'kb_archive_fsrs');
    expect(archive.values.kb_fsrs_vi).toBe(fixture.kb_fsrs_vi);
    expect(archive.values['kb_revlog_2026-10']).toBe(fixture['kb_revlog_2026-10']);
    expect(archive.values.kb_srs_known).toBe(fixture.kb_srs_known);
    expect(await value(page,'kb_sm2_version')).toBe(1);
    for (const k of ['kb_fsrs_vi','kb_fsrs_zh','kb_revkeys','kb_revlog_2026-10','kb_srs_undo','kb_srs_known','kb_srs','kb_custom','kb_newtoday'])
      expect(await value(page,k),k).toBeNull();
    expect((await value(page,'kb_srs_day')).vi).toMatchObject({extra:0,skipped:[]});
    for (const k of ['kb_srs_cfg','kb_auto','kb_mute']) expect(await value(page,k)).toEqual(JSON.parse(fixture[k]));
    await page.locator('#open-deck').click();
    await expect(page.locator('[name=reviewLimit]')).toHaveValue('50');
    await page.locator('#deck-options [type=submit]').click();
    await page.locator('#flip').click();
    await expect(page.locator('#cardbox .rate small')).toHaveText(['1分後','6分後','10分後',/^[345]日後$/]);
    await page.locator('#cardbox [data-r="3"]').click();
    expect(Object.values(await value(page,'kb_fsrs_vi'))[0][4]).toBe(1);
    await page.reload();
    await expect(page.locator('#cardbox .stage')).toBeVisible();
    expect(await value(page,'kb_archive_fsrs')).toEqual(archive);
    expect(Object.values(await value(page,'kb_fsrs_vi'))[0][4]).toBe(1);
  } finally {await app.close();}
});

test('failed archive leaves storage unchanged, blocks grading and retries on reload',async ({browser})=>{
  const fixture = fsrsFixture();
  const app = await openApp(browser,{storage:fixture,failArchive:true});
  const {page} = app;
  try {
    await expect(page.locator('#storage-update-error')).toHaveText('データの更新に失敗しました。ページを読みこみ直してください。');
    await expect(page.locator('#flip, .rate button, #undo-cards')).toHaveCount(0);
    await page.keyboard.press('Space');
    await page.keyboard.press('3');
    expect(await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)))).toEqual(fixture);
    await page.evaluate(()=>sessionStorage.setItem('__allowStorage','1'));
    await page.reload();
    await expect(page.locator('#cardbox .stage')).toBeVisible();
    expect(await value(page,'kb_fsrs_vi')).toBeNull();
    expect((await value(page,'kb_archive_fsrs')).values.kb_fsrs_vi).toBe(fixture.kb_fsrs_vi);
  } finally {await app.close();}
});

test('versioned SM-2 leech stays live under the historical fsrs storage key',async ({browser})=>{
  const id = model.SRS_ORDER.vi[0];
  const card = [29000000,21,2500,2,17,8,0,28990000,0,1];
  const app = await openApp(browser,{storage:jsonStorage({kb_sm2_version:1,kb_fsrs_vi:{[id+':r']:card}})});
  try {
    await expect(app.page.locator('#cardbox .stage')).toContainText('リーチ');
    expect(await value(app.page,'kb_fsrs_vi')).toEqual({[id+':r']:card});
    expect(await value(app.page,'kb_archive_fsrs')).toBeNull();
    await app.page.locator('#open-deck').click();
    await expect(app.page.locator('#deck-options')).toContainText('リーチは 1 枚');
  } finally {await app.close();}
});
