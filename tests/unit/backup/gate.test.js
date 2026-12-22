// One reproduction per finding of docs/BACKUP_GATE.md (B1, S2–S5). S1 needs real tabs (browser spec).
import { afterEach, expect, it } from 'vitest';
import { createBackup, readBackup, records } from '../../../src/backup/records.js';
import { createEngine, STATE_KEY } from '../../../src/sync/engine.js';
import { pack, unpack } from '../../../src/sync/pack.js';
import { createLocal } from '../../../src/sync/local.js';
import { createMemoryVault } from '../../../src/backup/safety.js';
import { device, fakeServer, memory, review } from '../sync/helpers.js';
import { largeHistory } from './large.js';

const devices = [];
const base = { kb_sm2_version:1, kb_fsrs_archive_version:1 };
const make = async (server, initial = {}, uid = 'a', extra = {}) => {
  const d = await device(server, { ...base, ...initial }, uid, extra); devices.push(d); return d;
};
afterEach(() => { for (const d of devices.splice(0)) d.engine.stop(); });
const exported = async d => readBackup(JSON.stringify(await createBackup(records(d.storage))));
const live = server => server.rows().logs.filter(r => !r.deleted).length;
const reviewCount = values => Object.entries(values).filter(([k]) => k.startsWith('kb_revlog_'))
  .reduce((n, [, v]) => n + JSON.parse(v).length, 0);
const copies = async d => Promise.all((await d.vault.list()).map(c => d.vault.get(c.id)));

it.each([['signed-out', null], ['signed-in', 'a']])(
  'B1 %s: a cancelled download still leaves a verified copy that restores the records', async (_name, uid) => {
  const server = fakeServer(), a = await make(server, {}, uid); const empty = await exported(a);
  review(a); if (uid) await a.engine.syncNow(); const before = records(a.storage);
  await a.engine.importRecords(empty, async () => { /* cancelled: nothing was saved */ });
  expect(a.local.logs()).toHaveLength(0);
  const copy = (await copies(a)).find(c => reviewCount(c.values) === 1);
  expect(copy?.values).toEqual(before);
  await a.engine.importRecords(copy.values);
  expect(records(a.storage)).toEqual(before); if (uid) expect(live(server)).toBe(1);
});

it('B1: when the safety copy cannot be saved and verified, nothing changes', async () => {
  const backend = createMemoryVault().backend;
  backend.put = async () => { throw new DOMException('full', 'QuotaExceededError'); };
  const server = fakeServer(), a = await make(server, {}, 'a', { vault: createMemoryVault(backend) });
  const empty = await exported(a); review(a); await a.engine.syncNow(); const before = records(a.storage);
  await expect(a.engine.importRecords(empty)).rejects.toThrow('safety');
  expect(records(a.storage)).toEqual(before); expect(live(server)).toBe(1);
});

it('S2: a crash after ANY write leaves the complete old or complete new state, on device and server', async () => {
  let crashes = 0;
  for (let n = 1; n < 200; n++) {
    const server = fakeServer(), a = await make(server);
    review(a); a.storage.set('kb_read', ['new']); const file = await exported(a);
    for (const i of [2,3,4]) review(a, `w000${i}:vi:r`); a.storage.set('kb_read', ['old']); await a.engine.syncNow();
    let image = null, count = 0;
    a.storage.onWrite = () => { if (++count === n) {
      image = new Map(a.storage.values); image.vault = a.vault.backend.clone(); a.backend.fail = true;
    } };
    await a.engine.importRecords(file).catch(() => {});
    a.storage.onWrite = null; a.engine.stop();
    if (!image) break;
    crashes++;
    // Reboot from the disk image taken at the crash.
    const storage = memory(); for (const [k, v] of image) storage.values.set(k, v);
    const backend = server.client('a'), local = createLocal(storage);
    const engine = createEngine({ backend, local, vault: createMemoryVault(image.vault) });
    await engine.start(); await engine.syncNow(); engine.stop();
    const state = [local.logs().length, live(server), storage.get('kb_read')[0]];
    expect([[4,4,'old'], [1,1,'new']], `crash after write ${n}`).toContainEqual(state);
  }
  expect(crashes).toBeGreaterThan(3);
});

it('S3: the safety copy includes server reviews this device had not received yet', async () => {
  const server = fakeServer(), a = await make(server), b = await make(server); const empty = await exported(a);
  review(a); await a.engine.syncNow(); await b.engine.syncNow();
  review(b, 'w0002:vi:r'); await b.engine.syncNow();
  let downloaded;
  await a.engine.importRecords(empty, async values => { downloaded = values; });
  expect(reviewCount(downloaded)).toBe(2);
  expect((await copies(a)).map(c => reviewCount(c.values))).toContain(2);
});

it.each(['offline', 'error'])('S3: signed in but %s → the import does not start and says why', async kind => {
  const server = fakeServer(), a = await make(server); const empty = await exported(a);
  review(a); await a.engine.syncNow(); const before = records(a.storage);
  if (kind === 'offline') a.offline(); else a.backend.pullLogs = async () => { throw new Error('server'); };
  await expect(a.engine.importRecords(empty)).rejects.toMatchObject({ code: kind === 'offline' ? 'online' : 'unsynced' });
  expect(records(a.storage)).toEqual(before); expect(live(server)).toBe(1);
});

it('S3: while 「どちらの記録を使いますか？」 is unanswered, importing is refused', async () => {
  const server = fakeServer(), a = await make(server, { kb_read:['server'] }), b = await make(server, { kb_read:['local'] });
  expect(b.engine.status().state).toBe('choice');
  const before = records(b.storage), rows = server.rows();
  await expect(b.engine.importRecords(await exported(a))).rejects.toMatchObject({ code: 'choice' });
  expect(records(b.storage)).toEqual(before); expect(server.rows()).toEqual(rows);
});

it('S4: 20,000 reviews work while signed in: upload, import and restore within the browser quota', async () => {
  const server = fakeServer(), a = await make(server, {}, null);
  for (const [k, v] of Object.entries(largeHistory())) a.storage.set(k, v);
  a.storage.quota = 5_000_000;
  a.backend.setUser('a'); await new Promise(resolve => setTimeout(resolve, 20));
  await a.engine.syncNow();
  expect(a.engine.status().state).toBe('synced'); expect(live(server)).toBe(20000);
  const file = await exported(a); review(a, 'w0001:vi:r'); await a.engine.syncNow();
  await a.engine.importRecords(file);
  expect(a.engine.status().state).toBe('synced'); expect(live(server)).toBe(20000);
  expect(a.local.logs()).toHaveLength(20000);
  const used = [...a.storage.values].reduce((n, [k, v]) => n + k.length + v.length, 0);
  expect(used).toBeLessThan(4_000_000);
}, 120000);

it('S5: one unreadable card or review row does not make the backup useless, and nothing is dropped silently', async () => {
  const server = fakeServer(), a = await make(server, {}, null); review(a);
  const cards = a.storage.get('kb_fsrs_vi'); cards['w0009:r'] = ['broken'];
  a.storage.set('kb_fsrs_vi', cards);
  const file = await exported(a);
  expect(file.kb_fsrs_vi).toContain('broken');
  a.storage.set('kb_fsrs_vi', {});
  const result = await a.engine.importRecords(file);
  expect(result.unreadable).toMatchObject({ cards: 1 });
  expect(records(a.storage).kb_fsrs_vi).toBe(file.kb_fsrs_vi);
  expect((await copies(a)).some(c => c.values.kb_fsrs_vi === file.kb_fsrs_vi)).toBe(true);
});

it('D98: an interrupted import without its journal never pushes, and restoring a copy repairs it', async () => {
  const server = fakeServer(), a = await make(server); review(a); await a.engine.syncNow();
  const good = records(a.storage), rows = server.rows(); a.engine.stop();
  a.storage.set('kb_fsrs_vi', {}); a.storage.remove('kb_revlog_2026-12'); a.storage.set('kb_import_journal', 'lost');
  a.engine = createEngine({ backend: a.backend, local: a.local, vault: a.vault }); await a.engine.start();
  await a.engine.syncNow();
  expect(a.engine.status().interrupted).toBe(true); expect(server.rows()).toEqual(rows);
  await a.engine.importRecords(good, async () => {}, { trusted: true });
  expect(a.storage.get('kb_import_journal', null)).toBeNull(); expect(records(a.storage)).toEqual(good);
  expect(server.rows()).toEqual(rows);
});

it('D101: the compact sync state loses nothing the engine uses', async () => {
  const server = fakeServer(), a = await make(server, {}, null);
  for (const [k, v] of Object.entries(largeHistory(1500, 40))) a.storage.set(k, v);
  a.backend.setUser('a'); await new Promise(resolve => setTimeout(resolve, 20));
  a.offline(); review(a, 'w0001:vi:r'); const stored = a.storage.get(STATE_KEY); expect(stored.v).toBe(2);
  const state = unpack(stored);
  expect(Object.keys(state.logs)).toHaveLength(1501); expect(Object.keys(state.outbox).length).toBeGreaterThan(1);
  expect(unpack(JSON.parse(JSON.stringify(pack(state))))).toEqual(state);
  for (const [slot, entry] of Object.entries(state.outbox)) if (slot.startsWith('l:'))
    expect(entry.row.payload).toEqual(state.logs[slot.slice(2)].payload);
  a.offline(false); await a.engine.syncNow(); expect(live(server)).toBe(1501);
});
