// D104: the footer Reset keeps a verified safety copy first, like an import does.
import { afterEach, expect, it } from 'vitest';
import { records } from '../../../src/backup/records.js';
import { createMemoryVault } from '../../../src/backup/safety.js';
import { device, fakeServer, review } from '../sync/helpers.js';

const devices = [];
const base = { kb_sm2_version:1, kb_fsrs_archive_version:1 };
const make = async (server, uid = 'a', extra = {}) => { const d = await device(server, base, uid, extra); devices.push(d); return d; };
afterEach(() => { for (const d of devices.splice(0)) d.engine.stop(); });
const live = server => server.rows().logs.filter(r => !r.deleted).length;
// What the footer does to storage (src/app/footer.js), in the order that matters to sync.
const wipe = d => () => {
  for (const key of d.storage.keys().filter(k => /^kb_(fsrs_(zh|vi)|revkeys|revlog_)/.test(k))) d.storage.remove(key);
  d.storage.set('kb_read', []); d.storage.signal({ reset:true });
};
const copies = async d => Promise.all((await d.vault.list()).map(c => d.vault.get(c.id)));

it.each([['signed-out', null], ['signed-in', 'a']])('%s reset keeps a verified copy that restores every record', async (_n, uid) => {
  const server = fakeServer(), a = await make(server, uid);
  review(a); a.storage.set('kb_read', ['p1']); if (uid) await a.engine.syncNow();
  const before = records(a.storage);
  await a.engine.resetRecords(wipe(a));
  expect(a.local.logs()).toHaveLength(0); if (uid) expect(live(server)).toBe(0);
  const [copy] = await copies(a);
  expect(copy.reason).toBe('reset'); expect(copy.values).toEqual(before);
  await a.engine.importRecords(copy.values, async () => {}, { trusted:true });
  expect(records(a.storage)).toEqual(before); if (uid) expect(live(server)).toBe(1);
});

it('restoring after a signed-in reset restores the server and the other device', async () => {
  const server = fakeServer(), a = await make(server), b = await make(server);
  review(a); a.storage.set('kb_read', ['p1']); await a.engine.syncNow(); await b.engine.syncNow();
  review(b, 'w0002:vi:r'); await b.engine.syncNow();           // A has not received this one yet
  await a.engine.resetRecords(wipe(a)); await b.engine.syncNow();
  expect([live(server), a.local.logs().length, b.local.logs().length]).toEqual([0,0,0]);
  const copy = (await copies(a)).find(c => c.reason === 'reset');
  await a.engine.importRecords(copy.values, async () => {}, { trusted:true }); await b.engine.syncNow();
  expect([live(server), a.local.logs().length, b.local.logs().length]).toEqual([2,2,2]);
  expect(b.storage.get('kb_fsrs_vi')).toEqual(a.storage.get('kb_fsrs_vi'));
  expect(Object.keys(b.storage.get('kb_fsrs_vi'))).toHaveLength(2); expect(b.storage.get('kb_read')).toEqual(['p1']);
});

it('when the copy cannot be saved and verified, nothing is reset', async () => {
  const backend = createMemoryVault().backend; backend.put = async () => { throw new Error('full'); };
  const server = fakeServer(), a = await make(server, 'a', { vault:createMemoryVault(backend) });
  review(a); await a.engine.syncNow(); const before = records(a.storage);
  let called = false;
  await expect(a.engine.resetRecords(() => { called = true; })).rejects.toThrow('safety');
  expect(called).toBe(false); expect(records(a.storage)).toEqual(before); expect(live(server)).toBe(1);
});

it('signed in but offline: the reset does not start', async () => {
  const server = fakeServer(), a = await make(server); review(a); await a.engine.syncNow(); const before = records(a.storage);
  a.offline(); await expect(a.engine.resetRecords(wipe(a))).rejects.toMatchObject({ code:'online' });
  expect(records(a.storage)).toEqual(before); expect(await a.vault.list()).toEqual([]);
});
