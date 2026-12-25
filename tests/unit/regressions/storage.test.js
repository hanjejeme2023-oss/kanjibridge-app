// D121: records that storage or this version cannot use are kept.
import { beforeEach, expect, it } from 'vitest';
import { installStorage } from '../srs/fake-storage.js';
import { fakeServer, ids, openTab, wid } from './tabs.js';
process.env.TZ = 'Asia/Tokyo';
let disk, t; const now = () => t, k = i => `${wid(i)}:vi:r`;
beforeEach(() => { disk = installStorage(); t = Date.UTC(2026, 11, 22, 1); });

it('a grade that storage refused goes out with the next accepted write', async () => {
  const a = await openTab({ now }); a.render(); a.grade(k(1), 3); t += 60000;
  disk.fail = () => true; a.grade(k(2), 3); disk.fail = null; t += 60000;
  a.grade(k(3), 3);
  expect(Object.keys(disk.json('kb_fsrs_vi')).sort()).toEqual([1, 2, 3].map(i => `${wid(i)}:r`));
});
it('puts back a listening card that was lost, once, and only where the reading card has the mark', async () => {
  const a = await openTab({ now });
  const { restoreListening } = await import('../../../src/app/srs/scheduler.js');
  const card = [30000000, 10, 2500, 2, 3, 0, 0, 29985600];
  a.S.set('kb_fsrs_vi', { [`${wid(1)}:r`]: [...card, 1], [`${wid(2)}:r`]: card, [`${wid(3)}:r`]: [...card, 1], [`${wid(3)}:l`]: card });
  a.store.resetStoreCache();
  expect(restoreListening(now())).toBe(1); expect(restoreListening(now())).toBe(0);
  const cards = disk.json('kb_fsrs_vi');
  expect(Object.keys(cards).sort()).toEqual([`${wid(1)}:l`, `${wid(1)}:r`, `${wid(2)}:r`, `${wid(3)}:l`, `${wid(3)}:r`]);
  expect(cards[`${wid(1)}:l`][3]).toBe(0); expect(cards[`${wid(3)}:l`]).toEqual(card);
});
it('a card whose word this version does not know survives a grade', async () => {
  const server = fakeServer();
  const newer = await openTab({ now, backend: server.client('a'), wordIds: [...ids, 'w9999'] });
  await newer.engine.syncNow(); newer.render(); newer.grade('w9999:vi:r', 4); await newer.engine.syncNow(); newer.engine.stop();
  const phone = installStorage(); disk = phone;
  const older = await openTab({ now, backend: server.client('a') }); await older.engine.syncNow(); older.render();
  expect(Object.keys(phone.json('kb_fsrs_vi'))).toContain('w9999:r');
  t += 60000; older.grade(k(1), 3); await older.engine.syncNow();
  expect(server.rows().items.find(r => r.item_id === 'w9999:vi:r').deleted, 'deleted on the server').toBe(false);
});
it('D100: an unreadable card kept by an import survives the next grade byte for byte', async () => {
  const a = await openTab({ now }); a.render();
  const { createBackup, readBackup, records } = await import('../../../src/backup/records.js');
  const { commitRecords } = await import('../../../src/backup/commit.js');
  const { createMemoryVault } = await import('../../../src/backup/safety.js');
  a.grade(k(1), 3);
  const values = records(a.S), cards = JSON.parse(values.kb_fsrs_vi); cards[`${wid(5)}:r`] = [30000000, null, 2500, 2, 9, 0, 0, 29990000];
  values.kb_fsrs_vi = JSON.stringify(cards);
  await commitRecords(await readBackup(JSON.stringify(await createBackup(values))), [], { storage: a.S, vault: createMemoryVault() });
  expect(disk.json('kb_fsrs_vi')).toHaveProperty(`${wid(5)}:r`);
  a.render(); a.grade(k(2), 3);
  expect(disk.json('kb_fsrs_vi')).toHaveProperty(`${wid(5)}:r`);
});
it('export -> import on an empty device restores every study key', async () => {
  const a = await openTab({ now }); a.render();
  for (const i of [1, 2, 3]) { a.grade(k(i), i + 1); t += 60000; }
  a.undo.knownWithHistory(k(4), now()); a.undo.skipWithHistory(k(5), now()); a.today.addExtraNew('vi', 5, now());
  for (const [key, v] of Object.entries({ kb_custom: [wid(9)], kb_unknown: [wid(8)], kb_read: ['p1'], kb_rules: { x: [1] }, kb_ruletest: { x: { vi: 1 } }, kb_glyphquiz: { a: { zh: 1 } }, kb_target: 'both', kb_mute: true, kb_auto: false, kb_ex_open: true, kb_pairs_dir: 'mix' })) a.S.set(key, v);
  const { createBackup, readBackup, records } = await import('../../../src/backup/records.js');
  const file = JSON.stringify(await createBackup(records(a.S))), want = Object.fromEntries(disk.map);
  disk = installStorage();
  const b = await openTab({ now }); b.render();
  const { commitRecords } = await import('../../../src/backup/commit.js');
  const { createMemoryVault } = await import('../../../src/backup/safety.js');
  await commitRecords(await readBackup(file), [], { storage: b.S, vault: createMemoryVault() });
  const got = Object.fromEntries(disk.map); delete got.kb_records_epoch; delete want.kb_srs_undo;
  expect(got).toEqual(want);
});
