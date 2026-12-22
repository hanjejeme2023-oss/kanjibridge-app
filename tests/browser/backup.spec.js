import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { fakeServer } from '../unit/sync/helpers.js';
import { assertLanguage } from './lib/i18n.js';
import { openSyncApp, grade, reviewRows } from './lib/sync.js';
import { readBackup } from '../../src/backup/records.js';

const opened=[];
const open=async(...args)=>{const app=await openSyncApp(...args);opened.push(app);return app;};
test.afterEach(async()=>{for(const app of opened.splice(0))await app.close();});
async function exportFile(app) {
  await app.page.locator('#sync-account').click();
  const download=app.page.waitForEvent('download');await app.page.locator('#backup-export').click();
  const file=await download;expect(file.suggestedFilename()).toMatch(/^kanjibridge-backup-\d{8}-\d{4}\.json$/);
  return readFile(await file.path(),'utf8');
}
async function pick(app,text) {
  await app.page.locator('#sync-account').click();
  const choosing=app.page.waitForEvent('filechooser');await app.page.locator('#backup-import').click();
  await (await choosing).setFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(text)});
  await expect(app.page.locator('#backup-dialog')).toBeVisible();
}
async function confirm(app) {
  const download=app.page.waitForEvent('download');await app.page.locator('#backup-confirm').click();
  const file=await download,text=await readFile(await file.path(),'utf8');
  await expect(app.page.locator('#backup-dialog')).toContainText(/記録を読みこみました/);
  return readBackup(text);
}

test('signed-out download → reset → picker → full replace restores logs, settings and exact SM-2 states; auto-backup comes first',async({browser})=>{
  const app=await open(browser,fakeServer(),{user:null});
  if(browser.browserType().name()==='webkit')expect(await app.page.evaluate(()=>/iPhone/.test(navigator.userAgent)&&matchMedia('(pointer:coarse)').matches)).toBe(true);
  await grade(app.page,4);
  const before=await app.value('kb_fsrs_vi'),logs=await reviewRows(app),file=await exportFile(app),decoded=await readBackup(file);
  expect(decoded.kb_sm2_version).toBe('1');expect(decoded.kb_fsrs_archive_version).toBe('1');
  expect(file).not.toContain('kb_sync_state');expect(file).not.toContain('kb_srs_undo');expect(file).not.toContain('kb_debug_log');
  await app.page.locator('#reset').click();await app.page.locator('#reset').click();
  expect(await reviewRows(app)).toHaveLength(0);
  await pick(app,file);await expect(app.page.locator('#backup-dialog')).toContainText('今の記録は、このファイルの記録で置きかわります。');
  expect(await reviewRows(app)).toHaveLength(0);
  const automatic=await confirm(app);expect(JSON.parse(automatic.kb_fsrs_vi??'{}')).not.toEqual(before);
  expect(await app.value('kb_fsrs_vi')).toEqual(before);expect(await reviewRows(app)).toEqual(logs);
  expect(await app.value('kb_sync_state')).toBeNull();expect(await app.value('kb_srs_undo')).toBeNull();
  await app.page.locator('#backup-cancel').click();await app.page.reload();
  await expect(app.page.locator('#sync-account')).toBeVisible();expect(await app.value('kb_fsrs_vi')).toEqual(before);
});

test('invalid/corrupt/old-version files and cancel leave all records unchanged; no automatic download',async({browser})=>{
  const app=await open(browser,fakeServer(),{user:null,clock:true});await grade(app.page);const file=await exportFile(app);
  const before=await app.page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)));
  const old=JSON.parse(file);old.version=0;const corrupt=JSON.parse(file);corrupt.values.kb_target='"zh"';
  const downloads=[];app.page.on('download',d=>downloads.push(d));
  for(const [text,message] of [['{bad','形式が正しくありません'],[JSON.stringify(old),'このバージョン'],[JSON.stringify(corrupt),'ファイルがこわれている']]){
    await pick(app,text);await expect(app.page.locator('#backup-dialog')).toContainText(message);
    await expect(app.page.locator('#backup-confirm')).toBeHidden();await app.page.locator('#backup-cancel').click();
    expect(await app.page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)))).toEqual(before);
  }
  await pick(app,file);await app.page.locator('#backup-cancel').click();
  expect(downloads).toHaveLength(0);expect(await app.page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)))).toEqual(before);
});

test('a storage failure after auto-export restores exact original data, metadata and undo',async({browser})=>{
  const app=await open(browser,fakeServer(),{user:null,clock:true,storage:{kb_read:['old']}});
  await grade(app.page);const file=await exportFile(app);
  const parsed=JSON.parse(file);parsed.values.kb_read='["new"]';
  const {createBackup}=await import('../../src/backup/records.js');const replacement=JSON.stringify(await createBackup(parsed.values));
  await pick(app,replacement);
  const before=await app.page.evaluate(()=>{
    const snapshot=Object.fromEntries(Object.entries(localStorage)),set=Storage.prototype.setItem;
    let once=true;
    Storage.prototype.setItem=function(key,value){if(key==='kb_read'&&once){once=false;throw new DOMException('full','QuotaExceededError');}return set.call(this,key,value);};
    return snapshot;
  });
  const downloading=app.page.waitForEvent('download');await app.page.locator('#backup-confirm').click();
  const automatic=await readBackup(await readFile(await (await downloading).path(),'utf8'));
  expect(automatic.kb_read).toBe('["old"]');
  await expect(app.page.locator('#backup-dialog')).toContainText('記録を保存できませんでした');
  expect(await app.page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)))).toEqual(before);
});

test('signed-in replacement reaches server; offline device adopts it, clears active answer and cannot revive old reviews',async({browser})=>{
  const server=fakeServer(),a=await open(browser,server),b=await open(browser,server);
  await grade(a.page,4);await a.sync();await b.sync();const file=await exportFile(a),schedule=await a.value('kb_fsrs_vi');
  await b.context.setOffline(true);await grade(b.page,3);await b.page.locator('#flip').click();
  const displaced=await reviewRows(b);expect(displaced.length).toBeGreaterThan(1);
  await grade(a.page,3);await a.sync();expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(2);
  await pick(a,file);await confirm(a);expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(1);
  await b.context.setOffline(false);await b.sync();
  expect(await reviewRows(b)).toHaveLength(1);expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(1);
  expect(await b.value('kb_fsrs_vi')).toEqual(schedule);await expect(b.page.locator('#cardbox .reveal')).toHaveCount(0);
  expect((await b.value('kb_backup_recovery'))[0].values).toHaveProperty('kb_revlog_2026-11');
  await assertLanguage(b.page,'ja');
  await expect(b.page.locator('#backup-recovery-select')).toHaveAttribute('aria-label','置きかえ前の控えを選ぶ');
  await b.page.locator('#sync-account').click();await expect(b.page.locator('#sync-menu')).toContainText('未同期の復習');
  const downloading=b.page.waitForEvent('download');await b.page.locator('#backup-recovery-export').click();
  const recovery=await readBackup(await readFile(await (await downloading).path(),'utf8'));
  expect(JSON.parse(recovery['kb_revlog_2026-11'])).toEqual(displaced);
  await b.page.reload();await b.sync();await a.sync();expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(1);
});

for(const width of [375,390,768,1280])test(`menu and confirmation fit at ${width}px, signed in and signed out`,async({browser},testInfo)=>{
  const app=await open(browser,fakeServer(),{width});
  for(const signedIn of [true,false]){
    if(!signedIn)await app.page.evaluate(()=>window.__KB_SYNC_TEST__.signOut());
    await app.page.locator('#sync-account').click();
    for(const id of ['backup-export','backup-import']){
      await expect(app.page.locator(`#${id}`)).toBeVisible();
      const box=await app.page.locator(`#${id}`).boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(width);
    }
    expect(await app.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await app.page.screenshot({path:testInfo.outputPath(`menu-${width}-${signedIn}.png`)});
    await app.page.keyboard.press('Escape');
  }
  const file=await exportFile(app);await pick(app,file);
  const dialog=app.page.locator('#backup-dialog');expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  const box=await dialog.boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(width);
  await app.page.screenshot({path:testInfo.outputPath(`confirm-${width}.png`)});
});
