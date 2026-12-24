import { afterEach, expect, it, vi } from 'vitest';
import { createEngine, STATE_KEY } from '../../../src/sync/engine.js';
import { createLocal } from '../../../src/sync/local.js';
import { emptyDay } from '../../../src/app/srs/today.js';
import { rebuildCard } from '../../../src/sync/merge.js';
import { device, fakeServer, memory, review, undoReview, settle } from './helpers.js';
const devices = [];
const make = async (...args) => { const d = await device(...args); devices.push(d); return d; };
afterEach(() => { for (const d of devices.splice(0)) d.engine.stop(); vi.useRealTimers(); });
const logs = d => d.local.logs();
const card = d => d.storage.get('kb_fsrs_vi',{})['w0001:r'];

it('signed-out and unconfigured engines write no storage and keep study local', async () => {
  const s = fakeServer(), a = await make(s,{},null);
  expect(a.storage.keys()).toEqual([]);
  review(a); expect(s.rows().logs).toEqual([]); expect(a.storage.keys()).not.toContain(STATE_KEY);
  const store = memory(); const engine = createEngine({backend:null,local:createLocal(store)});
  await engine.start(); expect(store.keys()).toEqual([]); await engine.signIn(); expect(engine.status().state).toBe('error');
  expect(store.keys()).toEqual(['kb_debug_log']); expect(store.get('kb_debug_log').at(-1).event).toBe('sync-error'); engine.stop();
});
it('a review appears on a second device with its state and payload', async () => {
  const s = fakeServer(), a = await make(s), b = await make(s);
  const step = review(a); expect(a.engine.status().pending).toBe(2);
  await a.engine.syncNow(); await b.engine.syncNow();
  expect(logs(b)).toHaveLength(1); expect(card(b)).toEqual(step.next);
  expect(s.rows().logs[0].payload).toEqual(step.row);
});
it('same-card offline reviews converge, retain both logs, and replay deterministically', async () => {
  const s = fakeServer(), a = await make(s), b = await make(s);
  a.offline(); b.offline(); review(a,undefined,3); review(b,undefined,4,Date.UTC(2026,11,21,3,1));
  await a.engine.syncNow(); expect(a.engine.status().state).toBe('offline'); expect(a.engine.status().pending).toBeGreaterThan(0);
  a.offline(false); b.offline(false); await a.engine.syncNow(); await b.engine.syncNow(); await a.engine.syncNow();
  expect(logs(a)).toHaveLength(2); expect(logs(b)).toHaveLength(2); expect(card(a)).toEqual(card(b));
  const serverLogs = Object.fromEntries(s.rows().logs.map(r=>[r.log_id,r]));
  expect(card(a)).toEqual(rebuildCard('w0001:vi:r',serverLogs,{}));
});
it('undo of a synced review spreads a tombstone and removes the card on both devices', async () => {
  const s = fakeServer(), a = await make(s), b = await make(s);
  const step = review(a); await a.engine.syncNow(); await b.engine.syncNow();
  undoReview(a,step); await a.engine.syncNow(); await b.engine.syncNow();
  expect(s.rows().logs).toHaveLength(1); expect(s.rows().logs[0].deleted).toBe(true);
  expect(logs(a)).toHaveLength(0); expect(logs(b)).toHaveLength(0); expect(card(a)).toBeUndefined(); expect(card(b)).toBeUndefined();
});
it('identical milliseconds and different local key indices still retain both reviews', async () => {
  const s = fakeServer(), a = await make(s,{kb_revkeys:['different:zh:r']}), b = await make(s);
  review(a); review(b); await a.engine.syncNow(); await b.engine.syncNow(); await a.engine.syncNow();
  expect(logs(a)).toHaveLength(2); expect(new Set(logs(a).map(r=>r.payload[0])).size).toBe(2);
  expect(card(a)).toEqual(card(b)); expect(s.rows().logs[0].payload[1]).not.toBe(s.rows().logs[1].payload[1]);
});
it('failed pushes retain the outbox and retry after reload', async () => {
  const s = fakeServer(), a = await make(s); a.backend.fail = true; review(a);
  await a.engine.syncNow(); expect(a.engine.status().state).toBe('error');
  const before = a.storage.get(STATE_KEY); expect(Object.keys(before.outbox)).toHaveLength(2);
  a.engine.stop(); a.backend.fail = false;
  const engine = createEngine({backend:a.backend,local:a.local}); devices.push({engine}); await engine.start();
  expect(s.rows().logs).toHaveLength(1); expect(engine.status().pending).toBe(0);
});
it('never acknowledges a newer local revision with an older response', async () => {
  const s = fakeServer(), a = await make(s); let release, entered;
  const enteredPromise = new Promise(r=>entered=r), blocked = new Promise(r=>release=r);
  let first = true;
  s.beforePushItems = async () => { if(first) { first=false; entered(); await blocked; } };
  a.storage.set('kb_mute',true); const sync = a.engine.syncNow(); await enteredPromise;
  a.storage.set('kb_mute',false); release(); await sync;
  expect(s.rows().items.find(r=>r.item_id==='mute').value).toBe(false); expect(a.engine.status().pending).toBe(0);
});
it('batches never exceed 500 and inclusive cursors safely repeat boundary rows', async () => {
  const initial = {kb_custom:Array.from({length:1003},(_,i)=>`w${i}`)}, s=fakeServer(), a=await make(s,initial);
  expect(s.rows().items.filter(r=>!r.deleted)).toHaveLength(1003);
  expect(s.batches.every(([,n])=>n<=500)).toBe(true);
  const b=await make(s); await b.engine.syncNow(); expect(b.storage.get('kb_custom')).toHaveLength(1003);
  expect(b.storage.get(STATE_KEY).cursors.items).toBe(s.rows().items.map(r=>r.updated_at).sort().at(-1));
});
it('both populated sides stop for a choice and cancel never uploads or replaces', async () => {
  const s=fakeServer(), a=await make(s); review(a); await a.engine.syncNow();
  const b=await make(s,{kb_read:['p1']}); expect(b.engine.status().state).toBe('choice');
  b.engine.cancelChoice(); b.storage.set('kb_read',['p1','p2']); await b.engine.syncNow();
  expect(s.rows().items.some(r=>r.kind==='read')).toBe(false); expect(b.storage.get('kb_read')).toEqual(['p1','p2']);
});
it('choosing local replaces remote records and old logs completely', async () => {
  const s=fakeServer(), a=await make(s); review(a); a.storage.set('kb_read',['old']); await a.engine.syncNow();
  const b=await make(s,{kb_custom:['new']}); await b.engine.choose('local');
  expect(s.rows().logs.every(r=>r.deleted)).toBe(true);
  expect(s.rows().items.filter(r=>!r.deleted).map(r=>r.kind)).toEqual(['custom']);
  expect(b.storage.get('kb_custom')).toEqual(['new']);
});
it('choosing server removes all local synced categories but keeps device backups', async () => {
  const s=fakeServer(), a=await make(s,{kb_custom:['remote']});
  const b=await make(s,{kb_read:['local'],kb_archive_fsrs:{keep:true},kb_srs_undo:{steps:[1]}});
  await b.engine.choose('server');
  expect(b.storage.get('kb_custom')).toEqual(['remote']); expect(b.storage.get('kb_read',null)).toBeNull();
  expect(b.storage.get('kb_archive_fsrs')).toEqual({keep:true}); expect(b.storage.get('kb_srs_undo',null)).toBeNull();
});
it('sign-out keeps study data, marks it unowned, and another user must choose even if server is empty', async () => {
  const s=fakeServer(), a=await make(s,{kb_read:['private-a']}); await a.engine.signOut();
  expect(a.storage.get('kb_read')).toEqual(['private-a']); expect(a.storage.get(STATE_KEY).owner).toBeNull();
  a.backend.setNextUser('b'); await a.engine.signIn(); await settle();
  expect(a.engine.status().state).toBe('choice'); expect(s.rows('b').items).toHaveLength(0);
  await a.engine.choose('server'); expect(a.storage.get('kb_read',null)).toBeNull(); expect(s.rows('a').items).toHaveLength(1);
});
it('non-members never read or write sync data', async () => {
  const s=fakeServer(); s.members.delete('b'); const b=await make(s,{kb_read:['local']},'b');
  expect(b.engine.status().state).toBe('not-member'); b.storage.set('kb_read',['local','more']);
  await b.engine.syncNow(); expect(s.rows('b').items).toHaveLength(0); expect(b.storage.keys()).not.toContain(STATE_KEY);
});
it('revocation stops the engine without dropping queued work', async () => {
  const s=fakeServer(), a=await make(s); review(a); s.members.delete('a'); await a.engine.syncNow();
  expect(a.engine.status().state).toBe('not-member'); expect(a.engine.status().pending).toBe(2); expect(s.rows().logs).toHaveLength(0);
});
it('same-day concurrent counters cannot reduce the learned count', async () => {
  const s=fakeServer(), a=await make(s), b=await make(s);
  const da=emptyDay('2026-12-21'), db=emptyDay('2026-12-21'); da.vi.new=['a','b']; db.vi.new=['b','c'];
  a.storage.set('kb_srs_day',da); b.storage.set('kb_srs_day',db);
  await a.engine.syncNow(); await b.engine.syncNow(); await a.engine.syncNow();
  expect(a.storage.get('kb_srs_day').vi.new).toEqual(['a','b','c']);
  expect(b.storage.get('kb_srs_day').vi.new).toEqual(['a','b','c']);
});
it('storage guard pruning does not tombstone server logs or refill the pruned month', async () => {
  const s=fakeServer(), a=await make(s); review(a,undefined,3,Date.UTC(2026,8,1)); await a.engine.syncNow();
  a.storage.remove('kb_revlog_2026-09',{prune:true}); await a.engine.syncNow();
  expect(s.rows().logs[0].deleted).toBe(false); expect(a.storage.get('kb_revlog_2026-09',null)).toBeNull();
});
it('outbox metadata quota failure never removes the successful local review', async () => {
  const s=fakeServer(), a=await make(s);
  const original=a.storage.set.bind(a.storage);
  a.storage.set=(k,v,f)=>k===STATE_KEY ? false : original(k,v,f);
  review(a); expect(logs(a)).toHaveLength(1); expect(a.engine.status().state).toBe('error');
  a.storage.set=original; await a.engine.syncNow(); expect(s.rows().logs).toHaveLength(1);
});
it('first server download restores settings, while explicit preferences on both sides require a choice', async () => {
  const s=fakeServer(), a=await make(s,{kb_read:['p1'],kb_mute:true});
  const b=await make(s); expect(b.engine.status().state).toBe('synced');
  expect(b.storage.get('kb_read')).toEqual(['p1']); expect(b.storage.get('kb_mute')).toBe(true);
  const c=await make(s,{kb_mute:false}); expect(c.engine.status().state).toBe('choice');
});
it('a durable local replacement resumes after an interrupted upload', async () => {
  const s=fakeServer(), a=await make(s,{kb_read:['old']}), b=await make(s,{kb_custom:['new']});
  s.beforePushItems=async()=>{ throw new Error('connection lost'); }; await b.engine.choose('local');
  expect(b.storage.get(STATE_KEY).replacement.direction).toBe('local'); b.engine.stop();
  s.beforePushItems=null; const engine=createEngine({backend:b.backend,local:b.local}); devices.push({engine}); await engine.start();
  expect(s.rows().items.filter(r=>!r.deleted).map(r=>r.item_id)).toEqual(['new']); expect(engine.status().state).toBe('synced');
});
it('a durable server replacement resumes after local storage failure', async () => {
  const s=fakeServer(), a=await make(s,{kb_read:['remote']}), b=await make(s,{kb_custom:['local']});
  const remove=b.storage.remove.bind(b.storage); b.storage.remove=()=>false;
  await b.engine.choose('server'); expect(b.engine.status().state).toBe('error'); b.engine.stop(); b.storage.remove=remove;
  const engine=createEngine({backend:b.backend,local:b.local}); devices.push({engine}); await engine.start();
  expect(b.storage.get('kb_read')).toEqual(['remote']); expect(b.storage.get('kb_custom',null)).toBeNull(); expect(engine.status().state).toBe('synced');
});
it('a sign-out during an in-flight push cannot apply its response to another account', async () => {
  const s=fakeServer(), a=await make(s); let entered, release;
  const ready=new Promise(r=>entered=r), blocked=new Promise(r=>release=r);
  s.beforePushItems=async()=>{entered();await blocked;}; a.storage.set('kb_read',['a']);
  const pending=a.engine.syncNow(); await ready; await a.engine.signOut(); release(); await pending;
  expect(a.engine.status().state).toBe('signed-out'); expect(a.storage.get(STATE_KEY).owner).toBeNull();
});
it('retry backoff begins at two seconds and increases without dropping rows', async () => {
  const s=fakeServer(), a=await make(s); vi.useFakeTimers(); a.backend.fail=true; a.storage.set('kb_mute',true);
  await vi.advanceTimersByTimeAsync(2000); expect(a.engine.status().pending).toBe(1);
  await vi.advanceTimersByTimeAsync(2000); expect(a.engine.status().pending).toBe(1);
  a.backend.fail=false; await vi.advanceTimersByTimeAsync(4000);
  expect(a.engine.status().pending).toBe(0); expect(a.engine.status().state).toBe('synced');
});

it('offline startup captures undo durably and cannot mistake guard pruning for undo', async () => {
  const s=fakeServer(), a=await make(s); const step=review(a); await a.engine.syncNow(); a.engine.stop();
  a.backend.fail=true;
  const engine=createEngine({backend:a.backend,local:a.local,online:()=>false}); devices.push({engine}); await engine.start();
  undoReview(a,step); expect(engine.status().pending).toBeGreaterThan(0);
  expect(Object.values(a.storage.get(STATE_KEY).outbox).some(e=>e.row.log_id && e.row.deleted)).toBe(true);
});
it('pruning is refused if its durable mapping cannot be stored', async () => {
  const s=fakeServer(), a=await make(s); review(a,undefined,3,Date.UTC(2026,8,1)); await a.engine.syncNow();
  const original=a.storage.set.bind(a.storage); a.storage.set=(k,v,f)=>k===STATE_KEY?false:original(k,v,f);
  expect(a.storage.remove('kb_revlog_2026-09',{prune:true})).toBe(false);
  expect(a.local.logs()).toHaveLength(1);
});

it('simultaneous pushes converge even when a stale card response arrives last', async () => {
  const s=fakeServer(), a=await make(s), b=await make(s); review(a);review(b,undefined,4);
  let entered,release,first=true;const ready=new Promise(r=>entered=r),blocked=new Promise(r=>release=r);
  s.beforePushItems=async()=>{if(first){first=false;entered();await blocked;}};
  const pending=a.engine.syncNow();await ready;await b.engine.syncNow();release();await pending;
  await a.engine.syncNow();await b.engine.syncNow();
  expect(logs(a)).toHaveLength(2);expect(card(a)).toEqual(card(b));expect(card(a)[4]).toBe(2);
});
it('a conflict that first reaches seven days creates its listening card once', async () => {
  const s=fakeServer(), a=await make(s), b=await make(s); const start=Date.UTC(2026,11,21,3);
  // Both branches graduate at 4 days individually; together the second Easy exceeds 7 days.
  review(a,undefined,4,start);review(b,undefined,4,start+4*86400000);
  await a.engine.syncNow();await b.engine.syncNow();await a.engine.syncNow();
  expect(card(a)[1]).toBeGreaterThanOrEqual(7);expect(card(a)[8]).toBe(1);
  expect(a.storage.get('kb_fsrs_vi')['w0001:l']).toBeDefined();
  expect(a.storage.get('kb_fsrs_vi')['w0001:l']).toEqual(b.storage.get('kb_fsrs_vi')['w0001:l']);
  await a.engine.syncNow(); expect(a.storage.get('kb_fsrs_vi')['w0001:l'][4]).toBe(0);
});

it('page-hide urgency fences the generation then starts a bounded push before data pulls', async () => {
  const s=fakeServer(), a=await make(s);const order=[];
  const push=a.backend.pushItems.bind(a.backend),pull=a.backend.pullItems.bind(a.backend),generation=a.backend.generation.bind(a.backend);
  a.backend.generation=async(...args)=>{order.push('generation');return generation(...args);};
  a.backend.pushItems=async(...args)=>{order.push('push');return push(...args);};
  a.backend.pullItems=async(...args)=>{order.push('pull');return pull(...args);};
  a.storage.set('kb_custom',Array.from({length:800},(_,i)=>`w${i}`));
  await a.engine.syncNow({urgent:true});expect(order.slice(0,2)).toEqual(['generation','push']);
  expect(s.rows().items.filter(r=>!r.deleted)).toHaveLength(800);expect(s.batches.every(([,n])=>n<=500)).toBe(true);
});

it('explicit reset tombstones even historical reviews pruned only on this device', async () => {
  const s=fakeServer(), a=await make(s);review(a,undefined,3,Date.UTC(2026,8,1));await a.engine.syncNow();
  a.storage.remove('kb_revlog_2026-09',{prune:true});a.storage.remove('kb_fsrs_vi');a.storage.signal({reset:true});
  await a.engine.syncNow();expect(s.rows().logs.every(r=>r.deleted)).toBe(true);
  const b=await make(s);expect(b.local.logs()).toHaveLength(0);expect(card(b)).toBeUndefined();
});

it('malformed device-only bookkeeping never stops signed-out study', async () => {
  for (const bad of [null,1,'bad',[],{v:1,items:[],logs:{},outbox:{},cursors:{},seq:0}]) {
    const s=fakeServer(),a=await make(s,{kb_sync_state:bad},null);
    expect(a.engine.status().state).toBe('signed-out');review(a);expect(a.local.logs()).toHaveLength(1);
  }
  for (const lastSync of ['bad date',{toString:null},[],42]) {
    const s=fakeServer(),a=await make(s,{kb_sync_state:{v:1,items:{},logs:{},outbox:{},cursors:{},seq:0,lastSync}},null);
    expect(a.engine.status().lastSync).toBeNull();
  }
});

it('a first-sign-in race asks instead of replacing data that arrived after the empty-server check', async () => {
  const s=fakeServer();await make(s,{kb_read:['arrived-from-another-device']});
  const storage=memory({kb_custom:['local']}),local=createLocal(storage),backend=s.client('a');
  const original=backend.pullItems.bind(backend);let first=true;
  backend.pullItems=async(...args)=>{if(first){first=false;return [];}return original(...args);};
  const engine=createEngine({backend,local});devices.push({engine});await engine.start();
  expect(engine.status().state).toBe('choice');
  expect(s.rows().items.some(r=>r.kind==='read'&&!r.deleted)).toBe(true);
  expect(s.rows().items.some(r=>r.kind==='custom'&&!r.deleted)).toBe(false);
  expect(storage.get('kb_custom')).toEqual(['local']);
});

it('a failed local pull is reapplied before the cursor can mark it complete', async () => {
  const s=fakeServer(),a=await make(s),b=await make(s);
  a.storage.set('kb_read',['p1']);await a.engine.syncNow();
  const original=b.storage.set.bind(b.storage);b.storage.set=(k,v,f)=>k==='kb_read'?false:original(k,v,f);
  await b.engine.syncNow();expect(b.engine.status().state).toBe('error');
  b.storage.set=original;await b.engine.syncNow();
  expect(b.storage.get('kb_read')).toEqual(['p1']);expect(b.engine.status().state).toBe('synced');
});

it('a partially written log pull resumes after reload without duplicating UUIDs', async () => {
  const s=fakeServer(),a=await make(s),b=await make(s);
  review(a,'w0001:vi:r',3,Date.UTC(2026,8,1));review(a,'w0002:vi:r',4,Date.UTC(2026,11,21));await a.engine.syncNow();
  const original=b.storage.set.bind(b.storage);b.storage.set=(k,v,f)=>k==='kb_revlog_2026-12'?false:original(k,v,f);
  await b.engine.syncNow();expect(b.storage.get(STATE_KEY).pendingApply).toBe(true);b.engine.stop();b.storage.set=original;
  const engine=createEngine({backend:b.backend,local:b.local});devices.push({engine});await engine.start();
  expect(b.local.logs()).toHaveLength(2);expect(s.rows().logs).toHaveLength(2);expect(engine.status().state).toBe('synced');
});
it('local changes made after a failed pull do not delete incoming records that were not materialized', async () => {
  const s=fakeServer(),a=await make(s),b=await make(s);a.storage.set('kb_read',['remote']);await a.engine.syncNow();
  const original=b.storage.set.bind(b.storage);b.storage.set=(k,v,f)=>k==='kb_read'?false:original(k,v,f);
  await b.engine.syncNow();b.storage.set=original;b.storage.set('kb_read',['local']);await b.engine.syncNow();
  expect(b.storage.get('kb_read').sort()).toEqual(['local','remote']);
  expect(s.rows().items.filter(r=>r.kind==='read'&&!r.deleted)).toHaveLength(2);
});

it('partial physical writes refresh cached views before the learner can change them', async () => {
  const s=fakeServer(),a=await make(s);let store,visible=[];
  const b=await make(s,{},'a',{onData:()=>{if(store)visible=store.get('kb_read',[]);}});store=b.storage;
  a.storage.set('kb_read',['remote']);a.storage.set('kb_custom',['w1']);await a.engine.syncNow();
  const original=b.storage.set.bind(b.storage);b.storage.set=(k,v,f)=>k==='kb_custom'?false:original(k,v,f);
  await b.engine.syncNow();expect(visible).toEqual(['remote']);b.storage.set=original;
  b.storage.set('kb_read',[...visible,'local']);await b.engine.syncNow();
  expect(b.storage.get('kb_read').sort()).toEqual(['local','remote']);
  expect(s.rows().items.filter(r=>r.kind==='read'&&!r.deleted)).toHaveLength(2);
});

it('D87 archive and completion marker are never read or uploaded, and survive server replacement', async () => {
  const s=fakeServer(),archive={format:'kanjibridge-fsrs-archive',values:{old:'private archive bytes'}};
  const storage=memory({kb_archive_fsrs:archive,kb_fsrs_archive_version:1,kb_read:['local']});
  const original=storage.get.bind(storage);let reads=0;
  storage.get=(key,fallback)=>{if(key==='kb_archive_fsrs'||key==='kb_fsrs_archive_version'){reads++;throw new Error('archive read');}return original(key,fallback);};
  const local=createLocal(storage),backend=s.client('a'),engine=createEngine({backend,local});devices.push({engine});
  await engine.start();await engine.syncNow();expect(reads).toBe(0);
  expect(JSON.stringify(s.rows())).not.toContain('private archive bytes');
  expect(s.rows().items.map(r=>r.kind)).toEqual(['read']);
  await engine.choose('server');expect(reads).toBe(0);expect(original('kb_archive_fsrs')).toEqual(archive);
  expect(original('kb_fsrs_archive_version')).toBe(1);
});
