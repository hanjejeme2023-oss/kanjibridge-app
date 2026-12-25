import { afterEach, expect, it } from 'vitest';
import { device, fakeServer, review, settle } from '../sync/helpers.js';
const ds = []; const make = async s => { const d = await device(s); ds.push(d); return d; };
afterEach(() => { for (const d of ds.splice(0)) d.engine.stop(); });
it('capacity pruning while signed out does not delete the server history', async () => {
  const s = fakeServer(), a = await make(s), b = await make(s);
  review(a,'w0001:vi:r',4,Date.UTC(2026,8,1)); review(a,'w0001:vi:r',3,Date.UTC(2026,11,20));
  await a.engine.syncNow(); await b.engine.syncNow();
  expect(b.local.logs()).toHaveLength(2);
  await a.engine.signOut();
  // store.js guard()/pruneLog(): over 4,000,000 characters the oldest month goes, with this exact call.
  expect(a.storage.remove('kb_revlog_2026-09',{prune:true})).toBe(true);
  a.backend.setNextUser('a'); await a.engine.signIn(); await settle(); await a.engine.syncNow(); await b.engine.syncNow();
  expect(a.engine.status().state).toBe('synced');
  expect(s.rows().logs.map(r=>r.deleted)).toEqual([false,false]);
  expect(b.local.logs()).toHaveLength(2);
});
