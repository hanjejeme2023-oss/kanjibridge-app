import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fakeServer } from '../sync/helpers.js';
// Two real page instances (own module memory) over one localStorage, as two browser tabs.
const disk = new Map();
beforeEach(() => { disk.clear(); vi.stubGlobal('localStorage', {
  get length() { return disk.size; }, key: i => [...disk.keys()][i] ?? null,
  getItem: k => disk.get(k) ?? null, setItem: (k,v) => { disk.set(k,String(v)); }, removeItem: k => { disk.delete(k); } }); });
const tabs = [];
afterEach(() => { for (const t of tabs.splice(0)) t.engine.stop(); vi.unstubAllGlobals(); });
const T = Date.UTC(2026,11,21,3);
async function tab(server, user = 'a') {
  vi.resetModules();
  const { S } = await import('../../../src/app/storage.js'); S.watchEpoch(() => {});
  const { upgrade } = await import('../../../src/app/srs/upgrade.js'); expect(upgrade()).toBe(true);
  const store = await import('../../../src/app/srs/store.js');
  const undo = await import('../../../src/app/srs/undo.js');
  const { createEngine } = await import('../../../src/sync/engine.js');
  const { createLocal } = await import('../../../src/sync/local.js');
  const net = { online: true }, backend = server.client(user);
  const engine = createEngine({ backend, local: createLocal(), online: () => net.online });
  await engine.start(); store.cardsOf('vi'); // the first render reads the cards
  const t = { store, engine, net, backend, grade: (w, at) => undo.gradeWithHistory(`${w}:vi:r`, 3, { now: at }) };
  tabs.push(t); return t;
}
const logged = t => { t.store.resetStoreCache(); const { revkeys, months } = t.store.readLog(); return Object.values(months).flat().map(r => revkeys[r[1]]).sort(); };
// What index.js does on visibilitychange: the hidden tab pushes, the shown tab syncs.
const switchTo = async (from, to) => { await from.engine.syncNow({ urgent: true }); await to.engine.syncNow(); };
it('signed out: grades made in two open tabs are all kept, each under its own word', async () => {
  const s = fakeServer(), one = await tab(s,null), two = await tab(s,null);
  one.grade('w0001', T); two.grade('w0002', T+60000); one.grade('w0003', T+120000); two.grade('w0004', T+180000);
  const reload = await tab(s,null);
  expect({ log: logged(reload), cards: Object.keys(reload.store.cardsOf('vi')).sort() })
    .toEqual({ log: ['w0001:vi:r','w0002:vi:r','w0003:vi:r','w0004:vi:r'], cards: ['w0001:r','w0002:r','w0003:r','w0004:r'] });
});
it('signed in, offline: grades made in two tabs all reach the server after both close', async () => {
  const s = fakeServer(), one = await tab(s), two = await tab(s);
  for (const t of [one,two]) { t.net.online = false; t.backend.fail = true; }
  one.grade('w0001', T); two.grade('w0002', T+60000); one.grade('w0003', T+120000); two.grade('w0004', T+180000);
  one.engine.stop(); two.engine.stop();
  await tab(s);
  expect(s.rows().logs.filter(r => !r.deleted).map(r => r.card_key).sort()).toEqual(['w0001:vi:r','w0002:vi:r','w0003:vi:r','w0004:vi:r']);
});
it('signed in, online with a completed sync at each tab switch', async () => {
  const s = fakeServer(), one = await tab(s), two = await tab(s);
  one.grade('w0001', T); await switchTo(one,two); two.grade('w0002', T+60000); await switchTo(two,one);
  one.grade('w0003', T+120000); await switchTo(one,two); two.grade('w0004', T+180000); await switchTo(two,one);
  one.engine.stop(); two.engine.stop(); await tab(s);
  expect(s.rows().logs.filter(r => !r.deleted).map(r => r.card_key).sort()).toEqual(['w0001:vi:r','w0002:vi:r','w0003:vi:r','w0004:vi:r']);
});
it('signed in, online, but the next grade comes before the pull of the tab switch finished', async () => {
  const s = fakeServer(), one = await tab(s), two = await tab(s);
  two.grade('w0001', T); await switchTo(two,one); one.grade('w0002', T+60000);
  await one.engine.syncNow(); two.grade('w0003', T+120000); await two.engine.syncNow(); await one.engine.syncNow();
  one.engine.stop(); two.engine.stop(); await tab(s);
  expect(s.rows().logs.filter(r => !r.deleted).map(r => r.card_key).sort()).toEqual(['w0001:vi:r','w0002:vi:r','w0003:vi:r']);
});
it('signed out: a review is never filed under another word', async () => {
  const s = fakeServer(), one = await tab(s,null), two = await tab(s,null);
  const { revkeyList } = two.store; revkeyList();   // what the time estimate of the first render does (estimate.js)
  one.grade('w0001', T); two.grade('w0002', T+60000);
  const reload = await tab(s,null);
  expect(logged(reload)).toEqual(['w0001:vi:r','w0002:vi:r']);
});
