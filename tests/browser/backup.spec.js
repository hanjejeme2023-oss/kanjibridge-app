import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { fakeServer } from '../unit/sync/helpers.js';
import { largeHistory } from '../unit/backup/large.js';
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
async function resetByMenu(app) {
  await app.page.locator('#sync-account').click();await app.page.locator('#reset').click();await app.page.locator('#reset-confirm').click();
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
  await resetByMenu(app);
  await expect(app.page.locator('#reset-dialog')).toHaveCount(0);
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
  expect(await b.value('kb_backup_recovery')).toBeNull();
  await assertLanguage(b.page,'ja');
  await b.page.locator('#sync-account').click();await expect(b.page.locator('#sync-menu')).toContainText('未同期の復習');
  await b.page.locator('#backup-copies').click();
  const kept=b.page.locator('.backup-copy').filter({hasText:'ほかの端末の読みこみの前'});await expect(kept).toHaveCount(1);
  const downloading=b.page.waitForEvent('download');await kept.getByRole('button',{name:'書き出す'}).click();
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

for(const user of [null,'a'])test(`S1 ${user?'signed-in':'signed-out'}: a second open tab cannot write old cards back after an import`,async({browser})=>{
  const server=fakeServer(),app=await open(browser,server,{user});
  const file=await exportFile(app);await grade(app.page,4);if(user)await app.sync();
  const other=await app.context.newPage();await other.goto(app.page.url());
  await other.locator('#cardbox .stage').waitFor({state:'attached'});
  await expect.poll(()=>other.evaluate(()=>window.__KB_SYNC_TEST__?.status().state)).toBe(user?'synced':'signed-out');
  await other.locator('#flip').click();
  await app.page.bringToFront();await pick(app,file);
  await app.page.locator('#backup-confirm').click();
  await expect(app.page.locator('#backup-dialog')).toContainText(/記録を読みこみました/);
  // The stale tab answers its open card (if it has not already reloaded itself).
  await other.bringToFront();await other.locator('#cardbox [data-r="2"]').click({timeout:2000}).catch(()=>{});
  await other.waitForTimeout(3000);
  expect(await reviewRows(app)).toHaveLength(0);
  expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(0);
});

async function openCopies(app) {
  await app.page.locator('#sync-account').click();await app.page.locator('#backup-copies').click();
  await expect(app.page.locator('#backup-dialog')).toContainText('置きかえ前の控え');
}
test('B1: cancel the download → the safety copy is still listed in the app and restores every record; deleting asks first',async({browser})=>{
  const server=fakeServer(),app=await open(browser,server,{width:375});
  const empty=await exportFile(app);await grade(app.page,4);await app.sync();
  const before=await reviewRows(app);
  await pick(app,empty);
  const download=app.page.waitForEvent('download');await app.page.locator('#backup-confirm').click();
  await (await download).cancel();
  await expect(app.page.locator('#backup-dialog')).toContainText('記録を読みこみました');
  await app.page.locator('#backup-cancel').click();expect(await reviewRows(app)).toHaveLength(0);
  await app.page.reload();await app.sync();
  await openCopies(app);
  const rows=app.page.locator('.backup-copy');await expect(rows).toHaveCount(1);await expect(rows.first()).toContainText('復習 1');
  await rows.first().getByRole('button',{name:'この控えに戻す'}).click();
  await app.page.locator('#backup-confirm').click();
  await expect(app.page.locator('#backup-dialog')).toContainText('記録を読みこみました');
  await app.page.locator('#backup-cancel').click();
  expect(await reviewRows(app)).toEqual(before);expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(1);
  await openCopies(app);await expect(rows).toHaveCount(2);
  const exporting=app.page.waitForEvent('download');await rows.nth(1).getByRole('button',{name:'書き出す'}).click();
  expect(await readFile(await (await exporting).path(),'utf8')).toContain('kb_revlog_2026-11');
  await rows.first().getByRole('button',{name:'削除'}).click();
  await expect(app.page.locator('#backup-dialog')).toContainText('削除すると元に戻せません');
  await app.page.locator('#backup-cancel').click();await openCopies(app);await expect(rows).toHaveCount(2);
  await rows.first().getByRole('button',{name:'削除'}).click();await app.page.locator('#backup-delete').click();
  await expect(rows).toHaveCount(1);
});

test('S2: the writes fail halfway and cannot be rolled back → the next start restores the old records from the real IndexedDB journal',async({browser})=>{
  const server=fakeServer(),app=await open(browser,server,{storage:{kb_read:['old']}});
  await grade(app.page,4);await app.sync();
  const values=await readBackup(await exportFile(app));
  const {createBackup}=await import('../../src/backup/records.js');
  const replacement={...values,kb_read:'["new"]'};delete replacement['kb_revlog_2026-11'];
  await pick(app,JSON.stringify(await createBackup(replacement)));
  // From the write of kb_read on, this page can change nothing any more.
  await app.page.evaluate(()=>{
    const set=Storage.prototype.setItem,remove=Storage.prototype.removeItem;let dead=false;
    Storage.prototype.setItem=function(key,value){if(key==='kb_read')dead=true;if(dead)throw new Error('dead');return set.call(this,key,value);};
    Storage.prototype.removeItem=function(key){if(dead)throw new Error('dead');return remove.call(this,key);};
  });
  await app.page.locator('#backup-confirm').click();
  await expect(app.page.locator('#backup-dialog')).toContainText('記録を保存できませんでした');
  expect(await app.value('kb_import_journal')).not.toBeNull();
  expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(1);
  await app.page.reload();await expect.poll(()=>app.page.evaluate(()=>window.__KB_SYNC_TEST__?.status().state)).toBe('synced');
  expect(await app.value('kb_import_journal')).toBeNull();expect(await app.value('kb_read')).toEqual(['old']);
  expect(await reviewRows(app)).toHaveLength(1);expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(1);
});

test('S4: 20,000 reviews, signed in: first upload, import and safety copy work within the real browser quota',async({browser})=>{
  test.setTimeout(240_000);
  const server=fakeServer(),app=await open(browser,server,{user:null,storage:largeHistory()});
  const synced=()=>expect.poll(async()=>(await app.status()).state,{timeout:120_000}).toBe('synced');
  app.backend.setNextUser('a');await app.page.locator('#sync-login').click();await synced();
  expect(server.rows().logs).toHaveLength(20000);
  const file=await exportFile(app);
  await grade(app.page,4);await app.sync();await synced();expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(20001);
  await pick(app,file);await app.page.locator('#backup-confirm').click();
  await expect(app.page.locator('#backup-dialog')).toContainText('記録を読みこみました',{timeout:120_000});
  expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(20000);
  expect(await reviewRows(app)).toHaveLength(20000);
  await app.page.locator('#backup-cancel').click();await openCopies(app);
  await expect(app.page.locator('.backup-copy').first()).toContainText('復習 20001');
  expect(await app.page.evaluate(()=>Object.entries(localStorage).reduce((n,[k,v])=>n+k.length+v.length,0))).toBeLessThan(4_000_000);
});

const resetButtons=async app=>{await app.page.locator('#sync-account').click();await app.page.locator('#reset').click();};
const active=app=>app.page.evaluate(()=>document.activeElement.id);
for(const user of [null,'a'])test(`D104 ${user?'signed-in':'signed-out'} reset: says a copy is kept, Enter/Escape cancel, and the copy restores`,async({browser})=>{
  const server=fakeServer(),app=await open(browser,server,{user,width:375});
  await grade(app.page,4);if(user)await app.sync();const before=await reviewRows(app);
  const dialog=app.page.locator('#reset-dialog');
  for(const key of ['Enter','Escape']){
    await resetButtons(app);await expect(dialog).toContainText('控えをこの端末に保存');
    expect(await active(app)).toBe('reset-cancel');await app.page.keyboard.press(key);
    await expect(dialog).toHaveCount(0);expect(await reviewRows(app)).toEqual(before);
  }
  await resetButtons(app);await app.page.locator('#reset-confirm').click();await expect(dialog).toHaveCount(0);
  expect(await reviewRows(app)).toHaveLength(0);
  if(user){await app.sync();expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(0);}
  await openCopies(app);const row=app.page.locator('.backup-copy').first();await expect(row).toContainText('リセットの前');
  await row.getByRole('button',{name:'この控えに戻す'}).click();
  await expect(app.page.locator('#backup-cancel')).toBeFocused();await app.page.keyboard.press('Enter');
  await expect(app.page.locator('#backup-dialog')).toBeHidden();expect(await reviewRows(app)).toHaveLength(0);
  await openCopies(app);await row.getByRole('button',{name:'削除'}).click();
  expect(await active(app)).toBe('backup-cancel');await app.page.keyboard.press('Escape');
  await openCopies(app);await row.getByRole('button',{name:'この控えに戻す'}).click();await app.page.locator('#backup-confirm').click();
  await expect(app.page.locator('#backup-dialog')).toContainText('記録を読みこみました');
  expect(await reviewRows(app)).toEqual(before);if(user)expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(1);
});

test('D105: the confirmation of a picked file and the first sign-in choice start on キャンセル',async({browser})=>{
  const server=fakeServer(),first=await open(browser,server);await grade(first.page);await first.sync();
  const app=await open(browser,server,{user:null});await grade(app.page);
  await pick(app,await exportFile(app));expect(await active(app)).toBe('backup-cancel');
  await app.page.keyboard.press('Enter');await expect(app.page.locator('#backup-dialog')).toBeHidden();
  app.backend.setNextUser('a');await app.page.locator('#sync-login').click();
  await expect(app.page.locator('#sync-choice')).toBeVisible();expect(await active(app)).toBe('sync-cancel-choice');
  const before=server.rows();await app.page.keyboard.press('Enter');
  await expect(app.page.locator('#sync-choice')).toBeHidden();expect(server.rows()).toEqual(before);
});

test('H1: after A resets, B signed in on the same browser sees none of A’s copies; A sees them again',async({browser})=>{
  const server=fakeServer(),app=await open(browser,server);
  await grade(app.page,4);await app.sync();
  await resetByMenu(app);await expect(app.page.locator('#reset-dialog')).toHaveCount(0);
  await openCopies(app);await expect(app.page.locator('.backup-copy')).toHaveCount(1);
  const as=async id=>{
    await app.page.evaluate(()=>window.__KB_SYNC_TEST__.signOut());
    // A dialog opened by the previous account closes by itself.
    await expect(app.page.locator('#backup-dialog')).toBeHidden();
    app.backend.setNextUser(id);await app.page.locator('#sync-login').click();
    await expect.poll(async()=>(await app.status()).user?.id).toBe(id);
    await expect.poll(async()=>(await app.status()).state).toMatch(/synced|choice/);
    if((await app.status()).state==='choice')await app.page.locator('#sync-use-server').click();
    await openCopies(app);
  };
  await as('b');await expect(app.page.locator('.backup-copy').filter({hasText:'リセットの前'})).toHaveCount(0);
  await app.page.locator('#backup-cancel').click();
  await as('a');await expect(app.page.locator('.backup-copy').filter({hasText:'リセットの前'})).toHaveCount(1);
});

test('H2: a signed-in reset that stops halfway through its writes is finished by the next start',async({browser})=>{
  const server=fakeServer(),app=await open(browser,server,{storage:{kb_read:['old']}});
  await grade(app.page,4);await app.sync();
  // From the removal of the cards on, this page changes nothing any more: neither storage nor IndexedDB.
  await app.page.evaluate(()=>{
    const set=Storage.prototype.setItem,remove=Storage.prototype.removeItem,put=IDBObjectStore.prototype.put;let dead=false;
    Storage.prototype.setItem=function(key,value){if(dead)throw new Error('dead');return set.call(this,key,value);};
    Storage.prototype.removeItem=function(key){if(dead)throw new Error('dead');remove.call(this,key);if(key==='kb_fsrs_vi')dead=true;};
    IDBObjectStore.prototype.put=function(...args){if(dead)throw new Error('dead');return put.apply(this,args);};
  });
  await resetByMenu(app);
  await expect(app.page.locator('#reset-dialog')).toContainText('リセットできませんでした');
  expect(await app.value('kb_import_journal')).not.toBeNull();
  expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(1);
  await app.page.reload();await app.sync();
  await expect.poll(()=>server.rows().logs.filter(r=>!r.deleted).length).toBe(0);
  expect(await app.value('kb_import_journal')).toBeNull();expect(await app.value('kb_read')).toEqual([]);
  expect(await reviewRows(app)).toHaveLength(0);
  await openCopies(app);await expect(app.page.locator('.backup-copy')).toContainText('復習 1');
});

test('H3: a file too large to restore is refused with its own message; nothing changes and nothing is downloaded',async({browser})=>{
  const server=fakeServer(),app=await open(browser,server,{storage:{kb_read:['old']}});
  await grade(app.page,4);await app.sync();
  const {createBackup}=await import('../../src/backup/records.js');
  const values=Object.fromEntries(Object.entries({kb_sm2_version:1,kb_fsrs_archive_version:1,...largeHistory(45000)}).map(([k,v])=>[k,JSON.stringify(v)]));
  await pick(app,JSON.stringify(await createBackup(values)));
  const before=await app.page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)));
  const downloads=[];app.page.on('download',d=>downloads.push(d));
  await app.page.locator('#backup-confirm').click();
  await expect(app.page.locator('#backup-dialog')).toContainText('大きすぎて');
  expect(downloads).toHaveLength(0);expect(await reviewRows(app)).toHaveLength(1);
  expect(await app.value('kb_read')).toEqual(['old']);expect(await app.value('kb_import_journal')).toBeNull();
  expect(Object.keys(await app.page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)))).sort()).toEqual(Object.keys(before).sort());
  expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(1);
});

for(const width of [375,390,768,1280])for(const user of [null,'a'])
test(`D111 ${width}px ${user?'signed in':'signed out'}: Reset is in the account menu, not in the footer; one press opens the dialog on Cancel; keyboard works`,async({browser})=>{
  const server=fakeServer(),app=await open(browser,server,{width,user});
  await grade(app.page,4);if(user)await app.sync();
  await expect(app.page.locator('footer button')).toHaveCount(1);await expect(app.page.locator('footer #about')).toBeVisible();
  const account=app.page.locator('#sync-account'),reset=app.page.locator('#reset'),dialog=app.page.locator('#reset-dialog');
  await account.focus();await app.page.keyboard.press('Enter');
  await expect(reset).toBeVisible();await expect(app.page.locator('#reset-divider')).toBeVisible();
  // Below the everyday items.
  expect((await reset.boundingBox()).y).toBeGreaterThan((await app.page.locator('#backup-copies').boundingBox()).y);
  const box=await reset.boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(width);
  for(let i=0;i<10&&!await reset.evaluate(el=>el===document.activeElement);i++)await app.page.keyboard.press('Tab');
  await expect(reset).toBeFocused();await app.page.keyboard.press('Enter');
  await expect(app.page.locator('#reset-cancel')).toBeFocused();
  await app.page.keyboard.press('Enter');await expect(dialog).toHaveCount(0);await expect(account).toBeFocused();
  await account.click();await reset.click();await app.page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);
  expect(await reviewRows(app)).toHaveLength(1);
  await resetByMenu(app);await expect(dialog).toHaveCount(0);
  expect(await reviewRows(app)).toHaveLength(0);
});
