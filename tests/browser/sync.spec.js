import { test, expect } from '@playwright/test';
import { fakeServer } from '../unit/sync/helpers.js';
import { openSyncApp, grade, reviewRows } from './lib/sync.js';
import { rebuildCard } from '../../src/sync/merge.js';
import { model } from './lib/i18n.js';

// Scheduler expectations run in the same time zone as the two devices.
process.env.TZ = 'Asia/Tokyo';

// In-memory backend is shared by isolated browser contexts; there are no credentials or external requests.
test.setTimeout(45000);
const opened=[];
const open=async(...args)=>{const app=await openSyncApp(...args);opened.push(app);return app;};
test.afterEach(async()=>{for(const app of opened.splice(0))await app.close();});

test('case 1: review on A appears on B, including the exact scheduler state',async({browser})=>{
  const server=fakeServer(), a=await open(browser,server), b=await open(browser,server);
  await grade(a.page); await a.sync(); await b.sync();
  expect(await reviewRows(a)).toHaveLength(1); expect(await reviewRows(b)).toHaveLength(1);
  expect(await b.value('kb_fsrs_vi')).toEqual(await a.value('kb_fsrs_vi'));
});
test('case 2: same-card offline reviews retain both histories and converge',async({browser})=>{
  const server=fakeServer(), a=await open(browser,server), b=await open(browser,server);
  await a.context.setOffline(true); await b.context.setOffline(true);
  await grade(a.page,3); await grade(b.page,4);
  expect((await a.status()).state).toBe('offline'); expect((await b.status()).pending).toBeGreaterThan(0);
  await a.context.setOffline(false); await b.context.setOffline(false);
  await a.sync(); await b.sync(); await a.sync();
  const rows=server.rows().logs; expect(rows).toHaveLength(2);
  expect(rows[0].card_key).toBe(rows[1].card_key);
  expect(await reviewRows(a)).toHaveLength(2); expect(await reviewRows(b)).toHaveLength(2);
  const expected=rebuildCard(rows[0].card_key,Object.fromEntries(rows.map(r=>[r.log_id,r])),{});
  const [word,,type]=rows[0].card_key.split(':');
  expect((await a.value('kb_fsrs_vi'))[`${word}:${type}`]).toEqual(expected);
  expect(await a.value('kb_fsrs_vi')).toEqual(await b.value('kb_fsrs_vi'));
});
test('case 3: undo of a synced review sends a tombstone and correct counts to B',async({browser})=>{
  const server=fakeServer(), a=await open(browser,server), b=await open(browser,server);
  await grade(a.page); await a.sync(); await b.sync();
  await a.page.locator('#undo-cards').click(); await a.sync(); await b.sync();
  expect(server.rows().logs).toHaveLength(1); expect(server.rows().logs[0].deleted).toBe(true);
  expect(await reviewRows(a)).toHaveLength(0); expect(await reviewRows(b)).toHaveLength(0);
  expect(await a.value('kb_fsrs_vi')).toEqual(await b.value('kb_fsrs_vi'));
  await expect(b.page.locator('#undo-cards')).toBeDisabled();
});
test('case 4: all four first-sign-in states and both replacement choices',async({browser})=>{
  const empty=fakeServer(), a=await open(browser,empty); expect((await a.status()).state).toBe('synced');
  expect(empty.rows().logs).toHaveLength(0);
  const server=fakeServer(), local=await open(browser,server,{storage:{kb_read:[model.PASSAGES[0].id]}});
  expect(server.rows().items.some(r=>r.kind==='read'&&!r.deleted)).toBe(true);
  const downloaded=await open(browser,server); expect((await downloaded.status()).state).not.toBe('choice');
  expect(await downloaded.value('kb_read')).toEqual([model.PASSAGES[0].id]);
  const both=await open(browser,server,{storage:{kb_custom:[model.SRS_ORDER.vi[2]]}});
  expect((await both.status()).state).toBe('choice');
  await both.page.evaluate(()=>window.__KB_SYNC_TEST__.cancelChoice()); await both.sync();
  expect(server.rows().items.some(r=>r.kind==='custom'&&!r.deleted)).toBe(false);
  await both.choose('server'); expect(await both.value('kb_custom')).toBeNull();
  expect(await both.value('kb_read')).toEqual([model.PASSAGES[0].id]);
  const localChoice=await open(browser,server,{storage:{kb_custom:[model.SRS_ORDER.vi[3]]}});
  await localChoice.choose('local'); expect(server.rows().items.filter(r=>r.kind==='read').every(r=>r.deleted)).toBe(true);
  expect(server.rows().items.some(r=>r.kind==='custom'&&!r.deleted)).toBe(true);
});
test('case 5: sign-out keeps data, another account cannot mix without a choice',async({browser})=>{
  const server=fakeServer(), a=await open(browser,server); await grade(a.page); await a.sync();
  const before=await a.value('kb_fsrs_vi'); await a.page.evaluate(()=>window.__KB_SYNC_TEST__.signOut());
  expect(await a.value('kb_fsrs_vi')).toEqual(before); expect((await a.status()).state).toBe('signed-out');
  a.backend.setNextUser('b'); await a.page.evaluate(()=>window.__KB_SYNC_TEST__.signIn());
  await expect.poll(async()=>(await a.status()).state).toBe('choice'); expect(server.rows('b').logs).toHaveLength(0);
  await a.choose('server'); expect(await reviewRows(a)).toHaveLength(0); expect(server.rows('a').logs).toHaveLength(1);
});
test('case 6: non-members keep learning locally and never start sync',async({browser})=>{
  const server=fakeServer(); server.members.delete('b'); const a=await open(browser,server,{user:'b'});
  expect((await a.status()).state).toBe('not-member'); await grade(a.page); await a.sync();
  expect(await reviewRows(a)).toHaveLength(1); expect(server.rows('b').logs).toHaveLength(0);
});
test('case 7: signed-out reviews and undo work without sync bookkeeping',async({browser})=>{
  const server=fakeServer(), a=await open(browser,server,{user:null});
  await grade(a.page); expect(await reviewRows(a)).toHaveLength(1);
  await a.page.locator('#undo-cards').click(); expect(await reviewRows(a)).toHaveLength(0);
  expect(await a.value('kb_sync_state')).toBeNull(); expect(server.rows().logs).toHaveLength(0);
});


test('screens: Google entry, account menu, retry, sign-out confirmation and data preservation',async({browser},testInfo)=>{
  const server=fakeServer(), a=await open(browser,server,{user:null,width:375});
  await expect(a.page.getByRole('button',{name:'ログイン',exact:true})).toBeVisible();
  await a.page.locator('#nav [data-v="read"]').click();
  await a.page.locator('#sync-login').click();
  await expect.poll(async()=>(await a.status()).state).not.toBe('signed-out'); await a.sync();
  await expect(a.page.locator('#sync-status')).toHaveText('同期済み');
  await a.page.locator('#sync-account').click();
  await expect(a.page.locator('#sync-menu')).toContainText('a@example.test');
  await expect(a.page.locator('#sync-menu')).toContainText('最後の同期：');
  await a.page.locator('#sync-now').click(); await a.sync();
  await expect(a.page.locator('#sync-menu')).toBeHidden();
  a.backend.fail=true; await a.page.locator('#sync-status').click();
  await expect(a.page.locator('#sync-status')).toHaveText('同期できませんでした');
  a.backend.fail=false; await a.page.locator('#sync-status').click();
  await expect(a.page.locator('#sync-status')).toHaveText('同期済み');
  await a.page.locator('#sync-account').click(); await a.page.locator('#sync-logout').click();
  await expect(a.page.locator('#sync-signout')).toHaveText(/ログアウトしますか？この端末の記録はそのまま残ります。/);
  await a.page.locator('#sync-cancel-logout').click(); await expect(a.page.locator('#sync-account')).toBeVisible();
  const before=await a.value('kb_read');
  await a.page.locator('#sync-account').click(); await a.page.locator('#sync-logout').click(); await a.page.locator('#sync-confirm-logout').click();
  await expect(a.page.locator('#sync-login')).toBeVisible(); expect(await a.value('kb_read')).toEqual(before);
  await a.page.screenshot({path:testInfo.outputPath('signed-out-375.png')});
});
test('screens: first-sign-in summaries, cancel and reopening, then server choice',async({browser},testInfo)=>{
  const server=fakeServer(), a=await open(browser,server); await grade(a.page); await a.sync();
  const b=await open(browser,server,{storage:{kb_custom:[model.SRS_ORDER.vi[3]]},width:375});
  const choice=b.page.locator('#sync-choice'); await expect(choice).toBeVisible();
  await expect(choice).toContainText('どちらの記録を使いますか？');
  await expect(choice).toContainText('サーバー：カード 1 枚'); await expect(choice).toContainText('この端末：カード 0 枚');
  expect(await choice.evaluate(d=>d.scrollWidth<=d.clientWidth)).toBe(true);
  await b.page.screenshot({path:testInfo.outputPath('choice-375.png')});
  await b.page.locator('#sync-cancel-choice').click(); await expect(choice).toBeHidden();
  await expect(b.page.locator('#sync-status')).toHaveText('同期する記録を選ぶ');
  await b.page.locator('#sync-status').click(); await expect(choice).toBeVisible();
  await b.page.keyboard.press('Escape'); await expect(choice).toBeHidden();
  await b.page.locator('#sync-account').click(); await b.page.locator('#sync-now').click();
  await expect(choice).toBeVisible(); await b.page.locator('#sync-use-server').click(); await expect(choice).toBeHidden();
  expect(await reviewRows(b)).toHaveLength(1);
});
test('screens: mobile and desktop header, offline pending notice, menu and every selected tab fit',async({browser},testInfo)=>{
  const server=fakeServer(), a=await open(browser,server,{width:375});
  await a.context.setOffline(true); await grade(a.page);
  await expect(a.page.locator('#sync-status')).toHaveText('オフライン（あとで同期します）');
  for(const width of [375,390,768,1280]){
    await a.page.setViewportSize({width,height:800});
    for(const view of ['cards','rules','ff','read','glyph']){
      await a.page.locator(`#nav [data-v="${view}"]`).click();
      const layout=await a.page.evaluate(()=>{
        const nav=document.querySelector('#nav').getBoundingClientRect(),button=document.querySelector('#nav .on').getBoundingClientRect();
        return {overflow:document.documentElement.scrollWidth-innerWidth,left:button.left-nav.left,right:nav.right-button.right};
      });
      expect(layout.overflow).toBeLessThanOrEqual(0); expect(layout.left).toBeGreaterThanOrEqual(-1);expect(layout.right).toBeGreaterThanOrEqual(-1);
    }
    await a.page.locator('#sync-account').click(); const menu=await a.page.locator('#sync-menu').boundingBox();
    expect(menu.x).toBeGreaterThanOrEqual(0); expect(menu.x+menu.width).toBeLessThanOrEqual(width);
    await a.page.screenshot({path:testInfo.outputPath(`offline-menu-${width}.png`)}); await a.page.keyboard.press('Escape');
  }
});
test('screens: not-a-member notice and OAuth return view',async({browser},testInfo)=>{
  const server=fakeServer();server.members.delete('b');
  const app=await open(browser,server,{user:'b',query:'?sync_view=glyph'});
  await expect(app.page.locator('#v-glyph')).toBeVisible(); expect(app.page.url()).not.toContain('sync_view');
  await expect(app.page.locator('#sync-notice')).toContainText('今は、招待した人だけが同期を使えます。このまま、この端末で勉強できます。');
  await app.page.screenshot({path:testInfo.outputPath('not-member-390.png')});
  await app.page.locator('#sync-notice-logout').click(); await app.page.locator('#sync-confirm-logout').click();
  await expect(app.page.locator('#sync-notice')).toBeHidden();await expect(app.page.locator('#sync-login')).toBeVisible();
});

test('signed-out study tolerates malformed sync metadata and dates',async({browser})=>{
  const server=fakeServer(),app=await open(browser,server,{user:null,storage:{kb_sync_state:{
    v:1,owner:null,previousOwner:null,initialized:false,cursors:{},items:{},logs:{},outbox:{},seq:0,lastSync:'not a date',
  }}});
  await expect(app.page.locator('#sync-login')).toBeVisible();await grade(app.page);
  await app.page.locator('#undo-cards').click();expect(await reviewRows(app)).toHaveLength(0);
});

test('account buttons and modal dialogs keep native keyboard actions without grading behind them',async({browser})=>{
  const server=fakeServer(),app=await open(browser,server,{user:null});
  await app.page.locator('#sync-login').focus();await app.page.keyboard.press('Enter');
  await expect.poll(async()=>(await app.status()).user?.id).toBe('a');await app.sync();
  await app.page.locator('#flip').click();
  await app.page.locator('#sync-account').focus();await app.page.keyboard.press('Enter');
  await expect(app.page.locator('#sync-menu')).toBeVisible();
  await app.page.keyboard.press('3');expect(await reviewRows(app)).toHaveLength(0);
  await app.page.keyboard.press('Escape');
  await app.page.locator('#sync-account').click();await app.page.locator('#sync-logout').click();
  await app.page.keyboard.press('3');await app.page.keyboard.press('Control+z');await app.page.keyboard.press('Meta+z');
  expect(await reviewRows(app)).toHaveLength(0);
  await app.page.locator('#sync-confirm-logout').focus();await app.page.keyboard.press('Enter');
  await expect(app.page.locator('#sync-login')).toBeVisible();expect(await reviewRows(app)).toHaveLength(0);
});

test('D87 raw archive stays device-only through sign-in, study and reload',async({browser})=>{
  const server=fakeServer(),app=await open(browser,server,{storage:{kb_sm2_version:0,
    kb_fsrs_vi:'{broken',kb_read:['fsrs-only-passage']}});
  const archive=await app.value('kb_archive_fsrs');
  expect(archive.values.kb_fsrs_vi).toBe(JSON.stringify('{broken'));
  expect(archive.values.kb_read).toBe(JSON.stringify(['fsrs-only-passage']));
  expect(await app.value('kb_read')).toBeNull();
  await grade(app.page);await app.sync();expect(server.rows().logs).toHaveLength(1);
  expect(JSON.stringify(server.rows())).not.toContain('fsrs-only-passage');
  expect(JSON.stringify(server.rows())).not.toContain('kb_archive_fsrs');
  await app.page.addInitScript(()=>{
    window.__archiveReads=0;const get=Storage.prototype.getItem;
    Storage.prototype.getItem=function(key){if(key==='kb_archive_fsrs'){window.__archiveReads++;throw new Error('archive read');}return get.call(this,key);};
  });
  await app.page.reload();await expect(app.page.locator('#sync-account')).toBeVisible();await app.sync();
  await grade(app.page);await app.sync();expect(server.rows().logs).toHaveLength(2);
  expect(await app.page.evaluate(()=>window.__archiveReads)).toBe(0);
});

// Gate regressions use the full validated deck shape, including the D80 day boundary.
test('G4-F1 synced dayStart keeps daily IDs/base and cannot introduce a third new card',async({browser})=>{
  const {defaults}=await import('../../src/app/srs/config.js');
  const {emptyDay}=await import('../../src/app/srs/today.js');
  const server=fakeServer(),backend=server.client('a');
  const config=hour=>({v:1,newPerDay:{main:{vi:2,zh:2}},deck:{...defaults,dayStart:hour}});
  const record=day=>{const value=emptyDay(day);value.vi.new=model.SRS_ORDER.vi.slice(0,2);value.vi.base=2;return value;};
  const rows=hour=>[{kind:'daily',item_id:hour===12?'2026-11-23':'2026-11-24',value:record(hour===12?'2026-11-23':'2026-11-24'),deleted:false},
    {kind:'setting',item_id:'srs_cfg',value:config(hour),deleted:false}];
  await backend.pushItems('a',rows(12));
  const app=await open(browser,server);
  const check=async(day,done=true)=>{
    expect((await app.status()).state).toBe('synced');
    expect(await app.value('kb_srs_day')).toEqual(record(day));
    if(done)await expect(app.page.locator('#flip')).toHaveCount(0);
  };
  await check('2026-11-23',false);
  // Existing introduced-but-ungraded cards remain answerable (§5.1); no fresh third card is allowed.
  const keys=[];
  for(let i=0;i<2;i++){
    const key=await app.page.locator('#cardbox .stage').getAttribute('data-card');
    expect(record('2026-11-23').vi.new.map(id=>`${id}:vi:r`)).toContain(key);keys.push(key);
    await grade(app.page,4);
  }
  expect(new Set(keys).size).toBe(2);await app.sync();await check('2026-11-23');
  await backend.pushItems('a',rows(4));await app.sync();await check('2026-11-24');
  // The previous day's row is already behind the cursor: changing only the setting must restore it too.
  await backend.pushItems('a',[rows(12)[1]]);await app.sync();await check('2026-11-23');
});

test('G4-F2 same-user return unions signed-out and other-device reviews without a dialog',async({browser})=>{
  const server=fakeServer(),a=await open(browser,server),b=await open(browser,server);
  await grade(a.page);await a.sync();await b.sync();
  await a.page.evaluate(()=>window.__KB_SYNC_TEST__.signOut());
  await a.page.reload();await expect(a.page.locator('#sync-login')).toBeVisible();
  await grade(a.page);await grade(b.page,4);await b.sync();
  await a.page.locator('#sync-login').click();
  await expect.poll(async()=>(await a.status()).state).not.toBe('signed-out');
  await a.sync();await b.sync();
  expect((await a.status()).state).toBe('synced');expect((await a.status()).choice).toBeNull();
  await expect(a.page.locator('#sync-choice')).toBeHidden();
  expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(3);
  expect(await reviewRows(a)).toHaveLength(3);expect(await reviewRows(b)).toHaveLength(3);
  expect(await a.value('kb_fsrs_vi')).toEqual(await b.value('kb_fsrs_vi'));
  await a.page.evaluate(()=>window.__KB_SYNC_TEST__.signOut());a.backend.setNextUser('b');
  await a.page.locator('#sync-login').click();await expect.poll(async()=>(await a.status()).state).toBe('choice');
  expect(server.rows('b').logs).toHaveLength(0);
});
