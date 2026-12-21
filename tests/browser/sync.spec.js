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
