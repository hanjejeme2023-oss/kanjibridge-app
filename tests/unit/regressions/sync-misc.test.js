import { afterEach, expect, it } from 'vitest';
import { createEngine, STATE_KEY } from '../../../src/sync/engine.js';
import { device, fakeServer, review, undoReview } from '../sync/helpers.js';
const ds = []; const make = async (s,i) => { const d = await device(s,i); ds.push(d); return d; };
afterEach(() => { for (const d of ds.splice(0)) d.engine.stop(); });
const reload = async d => { d.engine.stop(); d.engine = createEngine({ backend:d.backend, local:d.local, vault:d.vault }); await d.engine.start(); };
it('D100: an unreadable review row stays on the device after another device syncs', async () => {
  const s = fakeServer(), broken = [Date.UTC(2026,11,2),0,3,1000,'?',0,0,0];
  const a = await make(s,{ kb_revkeys:['w0001:vi:r'], kb_revlog_2026_12:[], 'kb_revlog_2026-12':[broken] });
  review(a); await a.engine.syncNow();
  expect(a.storage.get('kb_revlog_2026-12')).toContainEqual(broken);
  const b = await make(s); review(b,'w0002:vi:r'); await b.engine.syncNow(); await a.engine.syncNow();
  expect(a.storage.get('kb_revlog_2026-12')).toContainEqual(broken);
});
it('a grade made before sync is ready survives a resumed "use this device" upload', async () => {
  const s = fakeServer(), a = await make(s); review(a,'w0001:vi:r'); await a.engine.syncNow();
  const b = await make(s,{ kb_custom:['w0009'] }); expect(b.engine.status().state).toBe('choice');
  s.beforePushItems = async () => { throw new Error('connection lost'); };
  await b.engine.choose('local'); b.engine.stop(); s.beforePushItems = null;
  review(a,'w0002:vi:r',3,Date.UTC(2026,11,21,4)); await a.engine.syncNow();
  review(b,'w0003:vi:r',3,Date.UTC(2026,11,21,5));       // page open, sync code still loading
  await reload(b); await b.engine.syncNow(); await b.engine.syncNow();
  expect(b.local.logs().map(r=>r.card_key).sort()).toEqual(['w0002:vi:r','w0003:vi:r']);
});
it('control: compact metadata (>1000 reviews) keeps pending grades and undo over a reload', async () => {
  const s = fakeServer(), a = await make(s), b = await make(s);
  for (let i=0;i<1005;i++) review(a,`w${String(i%50).padStart(4,'0')}:vi:r`,3,Date.UTC(2026,8,1)+i*3600000);
  await a.engine.syncNow(); await b.engine.syncNow();
  const x = review(a,'w0001:vi:r',3,Date.UTC(2026,11,20)); await a.engine.syncNow();
  a.offline(); undoReview(a,x); review(a,'w0002:vi:r',1,Date.UTC(2026,11,21,1)); a.offline(false);
  expect(a.storage.get(STATE_KEY).v).toBe(2); await reload(a); await a.engine.syncNow(); await b.engine.syncNow(); await a.engine.syncNow();
  expect(s.rows().logs.filter(r=>!r.deleted)).toHaveLength(1006); expect(b.local.logs()).toHaveLength(1006); expect(a.local.logs()).toHaveLength(1006);
  expect(b.storage.get('kb_fsrs_vi')).toEqual(a.storage.get('kb_fsrs_vi'));
});
it('control: reset on one device, other device offline with a new review: only that review remains', async () => {
  const s = fakeServer(), a = await make(s), b = await make(s); review(a); await a.engine.syncNow(); await b.engine.syncNow();
  b.offline(); review(b,'w0002:vi:r');
  await a.engine.resetRecords(() => { for (const k of ['kb_revlog_2026-12','kb_fsrs_vi']) a.storage.remove(k); a.storage.signal({reset:true}); });
  b.offline(false); await b.engine.syncNow(); await a.engine.syncNow();
  expect(b.local.logs().map(r=>r.card_key)).toEqual(['w0002:vi:r']); expect(a.local.logs().map(r=>r.card_key)).toEqual(['w0002:vi:r']);
});
