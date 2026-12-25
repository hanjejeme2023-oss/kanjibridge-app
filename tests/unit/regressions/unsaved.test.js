// D125: study records that the browser refuses to save are kept in the tab, and saved as soon as it accepts them.
import { beforeEach, expect, it } from 'vitest';
import { installStorage } from '../srs/fake-storage.js';
import { fakeServer, openTab, wid } from './tabs.js';

process.env.TZ = 'Asia/Tokyo';
let disk, t, seen;
const now = () => t, k = (i) => `${wid(i)}:vi:r`;
const open = async (options) => { const tab = await openTab({ now, ...options }); tab.S.keepUnsaved((n) => seen.push(n)); return tab; };
beforeEach(() => { disk = installStorage(); t = Date.UTC(2026, 11, 22, 1); seen = []; });
const cards = () => Object.keys(disk.json('kb_fsrs_vi') ?? {}).sort();
const logged = () => (disk.json('kb_revlog_2026-12') ?? []).map((row) => disk.json('kb_revkeys')[row[1]]);

it('several answers, "Already know" and "Skip" given while storage is full are all saved later', async () => {
  const a = await open(); a.render(); a.grade(k(1), 3); t += 60000;
  expect(seen).toEqual([]);
  disk.fail = () => true;
  for (const i of [2, 3]) { a.today.introduce('vi', wid(i), now()); a.grade(k(i), 3); t += 60000; }
  a.undo.knownWithHistory(k(4), now()); a.undo.knownWithHistory(k(5), now()); a.undo.skipWithHistory(k(6), now());
  expect(seen.at(-1)).toBeGreaterThan(0);
  expect(cards()).toEqual([`${wid(1)}:r`]);
  expect(a.todayQueue('vi', { now: now() }).filter((x) => x.kind === 'new').map((x) => x.key)).not.toContain(k(4));
  expect(a.S.saveAgain()).toBe(false);
  disk.fail = null;
  expect(a.S.saveAgain()).toBe(true);
  expect(seen.at(-1)).toBe(0);
  expect(cards()).toEqual([1, 2, 3].map((i) => `${wid(i)}:r`));
  expect(logged()).toEqual([1, 2, 3].map(k));
  expect(disk.json('kb_srs_known')).toEqual([k(4), k(5)]);
  expect(disk.json('kb_srs_day').vi.new).toEqual(expect.arrayContaining([wid(2), wid(3)]));
  expect(disk.json('kb_srs_day').vi.skipped).toContain(k(6));
});

it('the next accepted write saves the rest by itself', async () => {
  const a = await open(); a.render(); disk.fail = () => true; a.grade(k(1), 3); t += 60000;
  disk.fail = null; a.grade(k(2), 3);
  expect([cards(), logged(), seen.at(-1)]).toEqual([[`${wid(1)}:r`, `${wid(2)}:r`], [k(1), k(2)], 0]);
});

it('the log is never stored before the list of card names it points to', async () => {
  const a = await open(); a.render(); a.grade(k(1), 3); t += 60000;
  disk.fail = (key) => key === 'kb_revkeys';
  a.grade(k(2), 3); t += 60000; a.grade(k(3), 3);
  expect(logged()).toEqual([k(1)]);
  disk.fail = null;
  expect(a.S.saveAgain()).toBe(true);
  expect(logged()).toEqual([1, 2, 3].map(k));
});

it('an answer that is not saved yet can be taken back when storage works again', async () => {
  const a = await open(); a.render(); a.grade(k(1), 3); t += 60000;
  disk.fail = (key) => key === 'kb_revlog_2026-12';
  a.grade(k(2), 3); disk.fail = null;
  a.undo.undo(now());
  a.S.saveAgain();
  expect([cards(), logged()]).toEqual([[`${wid(1)}:r`], [k(1)]]);
});

it('an undo that storage refuses changes nothing', async () => {
  const a = await open(); a.render(); a.grade(k(1), 3);
  const before = new Map(disk.map);
  disk.fail = (key) => key === 'kb_fsrs_vi';
  expect(a.undo.undo(now())).toBeNull();
  disk.fail = null;
  expect(a.S.saveAgain()).toBe(true);
  expect(disk.map).toEqual(before);
});

it('what another tab has saved since is not overwritten', async () => {
  const a = await open(), b = await openTab({ now });
  a.render(); disk.fail = () => true; a.grade(k(1), 3); disk.fail = null; t += 60000;
  b.render(); b.grade(k(2), 3); t += 60000;
  a.S.saveAgain(); a.grade(k(3), 3);
  expect(cards()).toEqual(expect.arrayContaining([`${wid(2)}:r`, `${wid(3)}:r`]));
});

it('settings are not kept, and records replaced by another tab are dropped', async () => {
  const a = await open(); a.render(); disk.fail = () => true;
  a.S.set('kb_mute', true); a.S.set('kb_srs_cfg', { v: 1 });
  expect(a.S.unsaved()).toEqual({});
  a.grade(k(1), 3);
  disk.fail = null; disk.setItem('kb_records_epoch', '"other"');
  expect(a.S.saveAgain()).toBe(false);
  expect([a.S.unsaved(), cards(), seen.at(-1)]).toEqual([{}, [], 0]);
});

it('signed in: the export has the refused answers, a reset is refused, and the server gets them after saving', async () => {
  const server = fakeServer(), a = await open({ backend: server.client('a') });
  await a.engine.syncNow(); a.render(); a.grade(k(1), 3); await a.engine.syncNow(); t += 60000;
  disk.fail = () => true;
  a.grade(k(2), 3);
  const file = a.engine.exportRecords();
  expect(Object.keys(JSON.parse(file.kb_fsrs_vi)).sort()).toEqual([1, 2].map((i) => `${wid(i)}:r`));
  await expect(a.engine.resetRecords()).rejects.toMatchObject({ code: 'storage' });
  disk.fail = null; a.S.saveAgain(); await a.engine.syncNow();
  expect(cards()).toEqual([1, 2].map((i) => `${wid(i)}:r`));
  const rows = server.rows();
  expect(rows.items.filter((r) => r.kind === 'card' && !r.deleted).map((r) => r.item_id).sort()).toEqual([k(1), k(2)]);
  expect(rows.logs.filter((r) => !r.deleted)).toHaveLength(2);
});
