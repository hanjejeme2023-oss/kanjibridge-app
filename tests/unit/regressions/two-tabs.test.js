import { beforeEach, expect, it } from 'vitest';
import { installStorage } from '../srs/fake-storage.js';
import { fakeServer, openTab, wid } from './tabs.js';
process.env.TZ = 'Asia/Tokyo';
let disk, t;
const now = () => t;
const k = i => `${wid(i)}:vi:r`;
const cards = () => disk.json('kb_fsrs_vi') ?? {};
const reviewed = () => { const keys = disk.json('kb_revkeys') ?? []; return (disk.json('kb_revlog_2026-12') ?? []).map(r => keys[r[1]]); };
beforeEach(() => { disk = installStorage(); t = Date.UTC(2026, 11, 22, 1); });
const tick = () => { t += 20000; };

it('CONTROL: one tab keeps everything', async () => {
  const a = await openTab({ now }); a.render();
  for (const i of [1, 2, 3]) { a.grade(k(i), 4); tick(); }
  expect(Object.keys(cards())).toHaveLength(3); expect(reviewed()).toEqual([k(1), k(2), k(3)]);
});
it('signed out: one grade in an old tab must keep the cards graded in the newer tab', async () => {
  const old = await openTab({ now }); old.render();          // left open in the background
  const fresh = await openTab({ now }); fresh.render();
  for (const i of [1, 2, 3, 4, 5]) { fresh.grade(k(i), 4); tick(); }
  expect(Object.keys(cards())).toHaveLength(5);
  old.grade(k(6), 3);                                       // back in the old tab, one grade
  expect(Object.keys(cards()).sort()).toEqual([1, 2, 3, 4, 5, 6].map(i => `${wid(i)}:r`));
});
it('signed out: the review log keeps every review and its right word when tabs alternate', async () => {
  const a = await openTab({ now }), b = await openTab({ now }); a.render(); b.render();
  a.grade(k(1), 4); tick(); b.grade(k(2), 4); tick(); a.grade(k(3), 4); tick();
  expect(reviewed()).toEqual([k(1), k(2), k(3)]);
});
it('signed out: a review is never attributed to another word', async () => {
  const a = await openTab({ now }), b = await openTab({ now }); a.render(); b.render();
  const answered = {};
  const g = (tab, i) => { answered[t] = k(i); tab.grade(k(i), 3); tick(); };
  g(a, 1); g(b, 2); g(a, 3); g(b, 2); g(a, 4); g(b, 2);
  const keys = disk.json('kb_revkeys');
  const wrong = disk.json('kb_revlog_2026-12').filter(r => keys[r[1]] !== answered[r[0]]).map(r => `answered ${answered[r[0]]}, stored as ${keys[r[1]]}`);
  expect(wrong).toEqual([]);
});

async function signedIn() {
  const server = fakeServer(), net = { up: true };
  const client = () => { const c = server.client('a'); return c; };
  const ca = client(), cb = client();
  const online = () => net.up;
  const a = await openTab({ now, backend: ca, online }); await a.engine.syncNow(); a.render();
  const b = await openTab({ now, backend: cb, online }); await b.engine.syncNow(); b.render();
  const set = up => { net.up = up; ca.fail = cb.fail = !up; };
  const live = () => server.rows().logs.filter(r => !r.deleted);
  return { server, a, b, set, live };
}
it('signed in, online: old tab grades, both sync: nothing lost (self-healing?)', async () => {
  const { a, b, live } = await signedIn();
  for (const i of [1, 2, 3]) { b.grade(k(i), 4); tick(); } await b.engine.syncNow();
  a.grade(k(4), 4); tick(); await a.engine.syncNow(); await b.engine.syncNow(); await a.engine.syncNow();
  expect(live().map(r => r.card_key).sort()).toEqual([k(1), k(2), k(3), k(4)]);
  expect(Object.keys(cards()).sort()).toEqual([1, 2, 3, 4].map(i => `${wid(i)}:r`));
});
it('signed in, offline in both tabs, then online: each review once on the server', async () => {
  const { a, b, set, live } = await signedIn();
  set(false);
  a.grade(k(1), 4); tick(); b.grade(k(2), 4); tick();
  set(true); await a.engine.syncNow(); await b.engine.syncNow(); await a.engine.syncNow(); await b.engine.syncNow();
  expect(live().map(r => r.card_key).sort()).toEqual([k(1), k(2)]);
});
it('signed in, offline, two tabs, both closed, reopened online: no review lost', async () => {
  const { a, b, set, live, server } = await signedIn();
  set(false);
  a.grade(k(1), 4); tick(); b.grade(k(2), 4); tick(); a.grade(k(3), 4); tick();
  a.engine.stop(); b.engine.stop(); set(true);
  const c = await openTab({ now, backend: server.client('a') }); await c.engine.syncNow();
  expect(live().map(r => r.card_key).sort()).toEqual([k(1), k(2), k(3)]);
  expect(Object.keys(cards()).sort()).toEqual([1, 2, 3].map(i => `${wid(i)}:r`));
});
it('signed in, online, grade in A then in B before A pushed: each review once and schedule unchanged', async () => {
  const { a, b, live } = await signedIn();
  a.grade(k(1), 3); const want = cards()[`${wid(1)}:r`]; tick(); b.grade(k(2), 4); tick();
  await a.engine.syncNow(); await b.engine.syncNow(); await a.engine.syncNow(); await b.engine.syncNow();
  expect(live().map(r => r.card_key).sort()).toEqual([k(1), k(2)]);
  expect(cards()[`${wid(1)}:r`]).toEqual(want);
});
it('CONTROL signed in: one tab offline then online, each review once', async () => {
  const server = fakeServer(), c = server.client('a'); let up = true;
  const a = await openTab({ now, backend: c, online: () => up }); await a.engine.syncNow(); a.render();
  up = false; c.fail = true; for (const i of [1, 2]) { a.grade(k(i), 4); tick(); } up = true; c.fail = false; await a.engine.syncNow(); await a.engine.syncNow();
  expect(server.rows().logs.filter(r => !r.deleted).map(r => r.card_key).sort()).toEqual([k(1), k(2)]);
});
it('signed in, online, focus sync finishes before the old tab grades (best case)', async () => {
  const { a, b, live } = await signedIn();
  for (const i of [1, 2, 3]) { b.grade(k(i), 3); tick(); }
  const want = { ...cards() };
  await b.engine.syncNow({ urgent: true });   // tab hidden
  await a.engine.syncNow();                   // tab focused
  a.grade(k(4), 3); tick(); await a.engine.syncNow();
  await b.engine.syncNow(); await a.engine.syncNow();
  expect(live().map(r => r.card_key).sort()).toEqual([k(1), k(2), k(3), k(4)]);
  for (const id of Object.keys(want)) expect(cards()[id], id).toEqual(want[id]);
});
it('signed in: a new card answered Good once keeps its 10-minute step', async () => {
  const { a, b, set } = await signedIn();
  set(false); a.grade(k(1), 3); const want = cards()[`${wid(1)}:r`]; tick(); b.grade(k(2), 3); tick();
  set(true); for (let i = 0; i < 2; i++) { await a.engine.syncNow(); await b.engine.syncNow(); }
  expect(cards()[`${wid(1)}:r`]).toEqual(want);
});
it('signed in: a review counted twice must not change the record of a mature card', async () => {
  const { a, b, set, live } = await signedIn();
  for (let d = 0; d < 3; d++) { a.grade(k(1), 4); await a.engine.syncNow(); t += 6 * 86400000 * (d + 1) - (d === 2 ? 0 : 0); }
  await b.engine.syncNow(); b.render();
  set(false);
  a.grade(k(1), 3); const want = cards()[`${wid(1)}:r`], n = live().length; tick();
  b.grade(k(2), 3); tick();
  set(true); for (let i = 0; i < 2; i++) { await a.engine.syncNow(); await b.engine.syncNow(); }
  const got = cards()[`${wid(1)}:r`];
  expect(got).toEqual(want);
});
