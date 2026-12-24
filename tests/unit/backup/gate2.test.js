// One reproduction per finding of docs/BACKUP_GATE_2.md (G1, H1–H3) and the owner's retention rule.
import { afterEach, describe, expect, it } from 'vitest';
import { records } from '../../../src/backup/records.js';
import { createMemoryVault } from '../../../src/backup/safety.js';
import { createEngine } from '../../../src/sync/engine.js';
import { createLocal } from '../../../src/sync/local.js';
import { device, fakeServer, memory, review, settle } from '../sync/helpers.js';
import { largeHistory } from './large.js';

const devices = [];
const base = { kb_sm2_version:1, kb_fsrs_archive_version:1 };
const make = async (server, uid = 'a', extra = {}, initial = {}) => {
  const d = await device(server, { ...base, ...initial }, uid, extra); devices.push(d); return d;
};
afterEach(() => { for (const d of devices.splice(0)) d.engine.stop(); });
const live = server => server.rows().logs.filter(r => !r.deleted).length;
const wipe = d => () => {
  for (const key of d.storage.keys().filter(k => /^kb_(fsrs_(zh|vi)|revkeys|revlog_)/.test(k))) d.storage.remove(key);
  d.storage.set('kb_read', []); d.storage.signal({ reset:true });
};
const list = d => d.engine.safety.list();
const ids = async d => (await list(d)).map(c => c.id);
const reset = d => d.engine.resetRecords(wipe(d));
// The oldest copy holds two reviews; nine later ones hold none.
async function tenCopies(d) {
  review(d); review(d, 'w0002:vi:r'); await d.engine.syncNow(); await reset(d);
  for (let i = 0; i < 9; i++) { d.storage.set('kb_read', [`p${i}`]); await d.engine.syncNow(); await reset(d); }
  expect(await list(d)).toHaveLength(10);
  return (await list(d)).at(-1);
}
const restore = async (d, id, before) => {
  const copy = await d.engine.safety.get(id);
  return d.engine.importRecords(copy.values, before, { trusted:true, copy:id });
};

describe('G1: a safety copy is removed only after the whole operation succeeded', () => {
  it.each([['signed-out', null], ['signed-in', 'a']])('%s: a failed restore of the oldest of 10 keeps every copy', async (_n, uid) => {
    const d = await make(fakeServer(), uid), oldest = await tenCopies(d), before = await ids(d);
    d.storage.set('kb_read', ['now']); await d.engine.syncNow();
    const transact = d.storage.transact.bind(d.storage);
    d.storage.transact = entries => entries.length > 1 ? false : transact(entries);
    await expect(restore(d, oldest.id)).rejects.toMatchObject({ code:'storage' });
    const after = await ids(d);
    for (const id of before) expect(after).toContain(id);
    expect((await d.engine.safety.get(oldest.id)).reviews).toBe(2);
  });

  it('no earlier copy is missing at any write of a restore; after success there are 10 and the restored one is among them', async () => {
    const server = fakeServer(), d = await make(server), oldest = await tenCopies(d), before = await ids(d);
    d.storage.set('kb_read', ['now']); await d.engine.syncNow();
    const missing = [];
    d.storage.onWrite = () => { for (const id of before) if (!d.vault.backend.stores.copies.has(id)) missing.push(id); d.storage.onWrite = null; };
    await restore(d, oldest.id);
    expect(missing).toEqual([]);
    const after = await ids(d);
    expect(after).toHaveLength(10); expect(after).toContain(oldest.id); expect(live(server)).toBe(2);
  });

  it('the chosen copy survives when another device’s replacement arrives during the restore', async () => {
    const server = fakeServer(), a = await make(server); await tenCopies(a);
    const chosen = (await list(a)).at(-2), b = await make(server);
    await b.engine.importRecords((await b.engine.exportRecords()));
    await restore(a, chosen.id);
    expect(await ids(a)).toContain(chosen.id);
  });

  it('copies left over by failures are cleaned up by the next successful operation', async () => {
    const d = await make(fakeServer(), null); await tenCopies(d);
    const transact = d.storage.transact.bind(d.storage);
    d.storage.transact = entries => entries.length > 1 ? false : transact(entries);
    for (const i of [1,2]) { d.storage.set('kb_read', [`fail${i}`]); await expect(reset(d)).rejects.toThrow(); }
    expect(await list(d)).toHaveLength(12);
    d.storage.transact = transact; d.storage.set('kb_read', ['ok']); await reset(d);
    expect(await list(d)).toHaveLength(10);
  });

  it('the newest and the copy with the most reviews are never removed automatically', async () => {
    const d = await make(fakeServer(), null), most = await tenCopies(d);
    for (let i = 0; i < 3; i++) { d.storage.set('kb_read', [`q${i}`]); await reset(d); }
    const after = await list(d);
    expect(after).toHaveLength(10); expect(after.map(c => c.id)).toContain(most.id);
    expect((await d.engine.safety.get(after[0].id)).values.kb_read).toBe('["q2"]');
  });
});

describe('H1: every copy belongs to one account, or to signed-out use', () => {
  const toB = async d => { await d.engine.signOut(); d.backend.setNextUser('b'); await d.backend.signIn(); await settle(); await d.engine.syncNow(); };

  it('another account cannot see, get, restore, delete or evict A’s copies', async () => {
    const server = fakeServer(), d = await make(server);
    review(d); await d.engine.syncNow(); await reset(d);
    const [mine] = await list(d), values = (await d.engine.safety.get(mine.id)).values;
    await toB(d);
    expect(d.engine.status().user.id).toBe('b');
    if (d.engine.status().state === 'choice') await d.engine.choose('server');
    expect(await list(d)).toEqual([]);
    await expect(d.engine.safety.get(mine.id)).rejects.toThrow();
    await d.engine.safety.remove(mine.id).catch(() => {});
    // A dialog opened while A was signed in cannot put A's records into B.
    await expect(d.engine.importRecords(values, undefined, { trusted:true, copy:mine.id })).rejects.toMatchObject({ code:'safety_read' });
    expect(server.rows('b').logs).toEqual([]);
    for (let i = 0; i < 12; i++) { d.storage.set('kb_read', [`b${i}`]); await d.engine.syncNow(); await reset(d); }
    expect(await list(d)).toHaveLength(10);
    expect(d.vault.backend.stores.copies.has(mine.id)).toBe(true);
  });

  it('records left by A and replaced when B signs in are copied for A, not for B', async () => {
    const server = fakeServer(), d = await make(server);
    server.client('b'); const other = await make(server, 'b'); other.storage.set('kb_read', ['b']); await other.engine.syncNow();
    review(d); await d.engine.syncNow(); await toB(d);
    if (d.engine.status().state === 'choice') await d.engine.choose('server');
    expect(await list(d)).toEqual([]);
    expect([...d.vault.backend.stores.copies.values()].map(c => c.owner)).toEqual(['a']);
  });

  it('copies made while signed out, and old copies without an owner, are shown only while signed out', async () => {
    const server = fakeServer(), d = await make(server, null);
    review(d); await reset(d);
    const [made] = await list(d);
    const old = { ...d.vault.backend.stores.copies.get(made.id), id:'preview', seq:0 }; delete old.owner;
    d.vault.backend.stores.copies.set('preview', old);
    expect(await ids(d)).toEqual([made.id, 'preview']);
    await d.backend.signIn(); await settle(); await d.engine.syncNow();
    expect(await list(d)).toEqual([]);
    await d.engine.signOut();
    expect(await ids(d)).toEqual([made.id, 'preview']);
  });
});

it.each([['signed-out', null], ['signed-in', 'a']])(
  'H2 %s: a page kill after ANY write of a reset leaves the complete old or the complete new state', async (_n, uid) => {
  let crashes = 0;
  for (let n = 1; n < 300; n++) {
    const server = fakeServer(), a = await make(server, uid);
    review(a); review(a, 'w0002:vi:r'); a.storage.set('kb_read', ['old']); a.storage.set('kb_custom', ['w0001']);
    await a.engine.syncNow();
    let image = null, count = 0;
    a.storage.onWrite = () => { if (++count === n) {
      image = new Map(a.storage.values); image.vault = a.vault.backend.clone(); a.backend.fail = true;
    } };
    await reset(a).catch(() => {});
    a.storage.onWrite = null; a.engine.stop();
    if (!image) break;
    crashes++;
    const storage = memory(); for (const [k, v] of image) storage.values.set(k, v);
    const local = createLocal(storage);
    const engine = createEngine({ backend:server.client(uid), local, vault:createMemoryVault(image.vault) });
    await engine.start(); await engine.syncNow(); engine.stop();
    const state = [local.logs().length, Object.keys(storage.get('kb_fsrs_vi', {})).length, storage.get('kb_read')];
    expect([[2,2,['old']], [0,0,[]]], `crash after write ${n}`).toContainEqual(state);
    if (uid) expect(live(server), `server, crash after write ${n}`).toBe(state[0]);
  }
  expect(crashes).toBeGreaterThan(3);
});

it('H3: a copy too large to restore is refused before anything changes, and stays exportable', async () => {
  const server = fakeServer(), a = await make(server);
  a.storage.quota = 5_241_888;                     // the measured browser limit
  review(a); await a.engine.syncNow();
  const values = Object.fromEntries(Object.entries({ ...base, ...largeHistory(45000) }).map(([k,v]) => [k, JSON.stringify(v)]));
  await a.vault.add({ reason:'reset', values, owner:'a' });
  const before = records(a.storage), rows = server.rows(), copies = await ids(a);
  let downloads = 0;
  await expect(restore(a, copies[0], async () => { downloads++; })).rejects.toMatchObject({ code:'large' });
  expect(downloads).toBe(0); expect(records(a.storage)).toEqual(before); expect(server.rows()).toEqual(rows);
  expect(await ids(a)).toEqual(copies);
  expect((await a.engine.safety.get(copies[0])).values).toEqual(values);
}, 60_000);
