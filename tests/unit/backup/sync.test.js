import { afterEach, expect, it } from 'vitest';
import { createBackup, readBackup, records } from '../../../src/backup/records.js';
import { createEngine, STATE_KEY } from '../../../src/sync/engine.js';
import { device, fakeServer, review } from '../sync/helpers.js';
const devices=[];
const base={kb_sm2_version:1,kb_fsrs_archive_version:1};
const make=async(server,initial={},uid='a')=>{const d=await device(server,{...base,...initial},uid);devices.push(d);return d;};
afterEach(()=>{for(const d of devices.splice(0))d.engine.stop();});
const snapshot=d=>records(d.storage);
// D96: copies are in the vault (IndexedDB in the app), oldest first here.
const displacedCopies=async d=>Promise.all((await d.vault.list()).filter(c=>c.reason==='other-device').reverse().map(c=>d.vault.get(c.id)));
const imported=async d=>readBackup(JSON.stringify(await createBackup(snapshot(d))));

it('signed-in import completely replaces server logs, cards, settings and progress without replaying the schedule',async()=>{
  const server=fakeServer(),a=await make(server);review(a,undefined,4);a.storage.set('kb_read',['original']);await a.engine.syncNow();
  const file=await imported(a),schedule=a.storage.get('kb_fsrs_vi');
  review(a,'w0002:vi:r');a.storage.set('kb_read',['later']);a.storage.set('kb_mute',true);await a.engine.syncNow();
  await a.engine.importRecords(file);
  expect(a.engine.status().state).toBe('synced');expect(a.storage.get('kb_fsrs_vi')).toEqual(schedule);
  expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(1);
  expect(server.rows().items.filter(r=>r.kind==='card'&&!r.deleted)).toHaveLength(1);
  expect(server.rows().items.filter(r=>r.kind==='read'&&!r.deleted).map(r=>r.item_id)).toEqual(['original']);
  expect(server.rows().items.some(r=>r.kind==='setting'&&r.item_id==='mute')).toBe(false);
  expect(a.storage.get(STATE_KEY).importJob).toBeNull();
});
it('offline second device adopts the new generation before pushing and retains unsynced reviews only in recovery',async()=>{
  const server=fakeServer(),a=await make(server),b=await make(server);
  review(a);await a.engine.syncNow();await b.engine.syncNow();const file=await imported(a);
  b.offline();review(b,'w0002:vi:r',4);b.storage.set('kb_mute',true);
  const displaced=snapshot(b);
  a.storage.set('kb_read',['not in backup']);await a.engine.syncNow();await a.engine.importRecords(file);
  b.offline(false);await b.engine.syncNow({urgent:true});
  expect(b.local.logs()).toHaveLength(1);expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(1);
  expect(b.storage.get('kb_fsrs_vi')).toEqual(a.storage.get('kb_fsrs_vi'));
  expect(b.storage.get('kb_mute',null)).toBeNull();expect(b.storage.get('kb_read',null)).toBeNull();
  expect((await displacedCopies(b))[0].values).toEqual(displaced);
  await b.engine.syncNow();await a.engine.syncNow();expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(1);
  expect(Object.keys(b.storage.get(STATE_KEY).outbox)).toHaveLength(0);
});
it.each(['pushItems','pushLogs'])('an in-flight stale %s is fenced on the server after import',async(method)=>{
  const server=fakeServer(),a=await make(server),b=await make(server);review(a);await a.engine.syncNow();await b.engine.syncNow();
  const file=await imported(a);review(b,'w0002:vi:r',4);
  const original=b.backend[method].bind(b.backend);let release,entered;
  const waiting=new Promise(resolve=>entered=resolve),blocked=new Promise(resolve=>release=resolve);
  b.backend[method]=async(...args)=>{entered();await blocked;return original(...args);};
  const running=b.engine.syncNow();await waiting;
  await a.engine.importRecords(file);release();await running;
  expect(b.engine.status().state).toBe('error');expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(1);
  await b.engine.syncNow();expect(b.local.logs()).toHaveLength(1);expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(1);
});
it('a lost replacement acknowledgement retries the same operation and keeps later local reviews exactly once',async()=>{
  const server=fakeServer(),a=await make(server);review(a);await a.engine.syncNow();const file=await imported(a);
  review(a,'w0002:vi:r');await a.engine.syncNow();
  const original=a.backend.replaceDataset.bind(a.backend);let fail=true;
  a.backend.replaceDataset=async(...args)=>{const result=await original(...args);if(fail){fail=false;throw new Error('ack lost');}return result;};
  await a.engine.importRecords(file);expect(a.engine.status().state).toBe('error');
  const token=a.storage.get(STATE_KEY).importJob.token;expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(1);
  review(a,'w0003:vi:r',4);await a.engine.syncNow();
  expect(a.storage.get(STATE_KEY).generation).toBe(token);expect(a.storage.get(STATE_KEY).importJob).toBeNull();
  expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(2);expect(a.local.logs()).toHaveLength(2);
});
it('a pending replacement resumes after reload; the raw D87 archive never reaches the server',async()=>{
  const server=fakeServer(),a=await make(server,{kb_archive_fsrs:{raw:'opaque archive'}});review(a);await a.engine.syncNow();const file=await imported(a);
  const original=a.backend.replaceDataset.bind(a.backend);a.backend.replaceDataset=async()=>{throw new Error('offline after local commit');};
  await a.engine.importRecords(file);expect(a.storage.get(STATE_KEY).importJob).not.toBeNull();a.engine.stop();
  a.backend.replaceDataset=original;a.engine=createEngine({backend:a.backend,local:a.local});await a.engine.start();
  expect(a.engine.status().state).toBe('synced');expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(1);
  expect(JSON.stringify(server.rows())).not.toContain('opaque archive');
});
it('signed-out import clears the old ownership baseline and never uploads without a later choice',async()=>{
  const server=fakeServer(),a=await make(server);review(a);await a.engine.syncNow();const before=server.rows(),file=await imported(a);
  await a.engine.signOut();file.kb_read='["signed-out"]';await a.engine.importRecords(file);
  expect(a.storage.get(STATE_KEY,null)).toBeNull();expect(server.rows()).toEqual(before);
  a.backend.setUser('a');await new Promise(resolve=>setTimeout(resolve,10));
  expect(a.engine.status().state).toBe('choice');expect(server.rows()).toEqual(before);
});
it('a generation reset rolls back if saving the recovery copy fails, then retries without resurrecting logs',async()=>{
  const server=fakeServer(),a=await make(server),b=await make(server);review(a);await a.engine.syncNow();await b.engine.syncNow();
  const file=await imported(a);review(b,'w0002:vi:r');const before=snapshot(b),metadata=b.storage.get(STATE_KEY);
  await a.engine.importRecords(file);b.storage.fail=true;await b.engine.syncNow();
  expect(snapshot(b)).toEqual(before);expect(b.storage.get(STATE_KEY)).toEqual(metadata);
  b.storage.fail=false;const put=b.vault.backend.put;b.vault.backend.put=async()=>{throw new Error('full');};
  await b.engine.syncNow();expect(snapshot(b)).toEqual(before);expect(b.storage.get(STATE_KEY)).toEqual(metadata);
  b.vault.backend.put=put;await b.engine.syncNow();expect(b.local.logs()).toHaveLength(1);expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(1);
});
it('legacy Stage 4 metadata without a generation adopts an already-imported dataset instead of uploading old reviews',async()=>{
  const server=fakeServer(),a=await make(server),b=await make(server);review(a);await a.engine.syncNow();await b.engine.syncNow();
  const file=await imported(a);b.offline();review(b,'w0002:vi:r');b.engine.stop();
  const old=b.storage.get(STATE_KEY);delete old.generation;b.storage.set(STATE_KEY,old);
  await a.engine.importRecords(file);b.offline(false);b.engine=createEngine({backend:b.backend,local:b.local,vault:b.vault});await b.engine.start();
  expect(b.local.logs()).toHaveLength(1);expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(1);expect(await displacedCopies(b)).toHaveLength(1);
});
it('multiple replacements retain all displaced copies, and a newer concurrent import wins safely',async()=>{
  const server=fakeServer(),a=await make(server),b=await make(server);review(a);await a.engine.syncNow();await b.engine.syncNow();
  const first=await imported(a),second={...first,kb_read:'["latest"]'};
  let release,entered;const waiting=new Promise(resolve=>entered=resolve),blocked=new Promise(resolve=>release=resolve);
  const importing=a.engine.importRecords(first,async()=>{entered();await blocked;});await waiting;
  await b.engine.importRecords(second);release();const result=await importing;expect(result.importSuperseded).toBe(true);
  expect(a.storage.get('kb_read')).toEqual(['latest']);expect(await displacedCopies(a)).toHaveLength(1);
  await b.engine.importRecords(first);await a.engine.syncNow();
  expect(await displacedCopies(a)).toHaveLength(2);expect((await displacedCopies(a))[0].values.kb_read).toBeUndefined();
});

it('ordinary local writes caused by the post-import render remain queued after the replacement snapshot',async()=>{
  const server=fakeServer(),a=await make(server);review(a);await a.engine.syncNow();const file=await imported(a);
  a.engine.stop();a.engine=createEngine({backend:a.backend,local:a.local,onData:change=>{
    if(change?.replace)a.storage.set('kb_read',['after-render']);
  }});await a.engine.start();
  await a.engine.importRecords(file);
  expect(a.storage.get('kb_read')).toEqual(['after-render']);
  expect(server.rows().items.some(r=>r.kind==='read'&&r.item_id==='after-render'&&!r.deleted)).toBe(true);
  expect(a.engine.status().pending).toBe(0);
});

it('import after a cancelled first-sign-in choice is answered keeps no stale choice even if the replacement needs retry',async()=>{
  const server=fakeServer(),a=await make(server,{kb_read:['server']}),b=await make(server,{kb_read:['local']});
  expect(b.engine.status().state).toBe('choice');
  const file=await imported(a);
  // S3: nothing is imported while the choice is open; answer it, then import.
  await expect(b.engine.importRecords(file)).rejects.toThrow('choice');
  await b.engine.choose('local');await a.engine.syncNow();
  b.backend.replaceDataset=async()=>{throw new Error('temporary failure');};
  const result=await b.engine.importRecords(file);
  expect(result.replacementPending).toBe(true);expect(result.choice).toBeNull();expect(result.state).toBe('error');
  expect(b.storage.get('kb_read')).toEqual(['server']);
});

it('a durable replacement job reports offline while disconnected even with no ordinary outbox rows',async()=>{
  const server=fakeServer(),a=await make(server);const file=await imported(a);
  a.backend.replaceDataset=async()=>{throw new Error('lost connection');};await a.engine.importRecords(file);
  a.offline();await a.engine.syncNow();expect(a.engine.status().state).toBe('offline');expect(a.engine.status().pending).toBe(1);
});
