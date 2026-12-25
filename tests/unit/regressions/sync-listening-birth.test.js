import { afterEach, expect, it } from 'vitest';
import { createScheduler, newCard, BIRTH_INTERVAL } from '../../../src/srs/sm2.js';
import { fromArray, toArray } from '../../../src/app/srs/store.js';
import { nextDayStart } from '../../../src/app/srs/day.js';
import { device, fakeServer, review } from '../sync/helpers.js';
const ds = []; const make = async s => { const d = await device(s); ds.push(d); return d; };
afterEach(() => { for (const d of ds.splice(0)) d.engine.stop(); });
const DAY = 86400000, T = Date.UTC(2026,11,1,3);
// Same writes, same order as src/app/srs/scheduler.js grade(): card, listening card, log.
function grade(d, rating, at) {
  const KEY = 'kb_fsrs_vi', cards = d.storage.get(KEY,{}), old = cards['w0001:r'];
  const { card, entry } = createScheduler().answerCard(old ? fromArray(old) : undefined, 'w0001:vi:r', rating, at);
  const birth = old?.[8] !== 1 && card.ivl >= BIRTH_INTERVAL, born = old?.[8] === 1 || birth;
  cards['w0001:r'] = toArray(card, born); d.storage.set(KEY, cards);
  if (birth && !cards['w0001:l']) { cards['w0001:l'] = toArray(newCard(nextDayStart(at))); d.storage.set(KEY, cards); }
  const keys = d.storage.get('kb_revkeys',[]); if (!keys.includes('w0001:vi:r')) { keys.push('w0001:vi:r'); d.storage.set('kb_revkeys',keys); }
  const month = `kb_revlog_${new Date(at).toISOString().slice(0,7)}`;
  d.storage.set(month, [...d.storage.get(month,[]), [at,keys.indexOf('w0001:vi:r'),rating,1000,entry.ivl,entry.lastIvl,entry.ease,entry.type]]);
}
it('a listening card born on two devices on different days survives the merge', async () => {
  const s = fakeServer(), a = await make(s), b = await make(s);
  grade(a,4,T); await a.engine.syncNow(); await b.engine.syncNow();   // 4 days, known to both
  expect(b.storage.get('kb_fsrs_vi')['w0001:r'][1]).toBe(a.storage.get('kb_fsrs_vi')['w0001:r'][1]);
  b.offline(); grade(b,3,T+5*DAY);                                     // phone, offline
  grade(a,3,T+6*DAY); await a.engine.syncNow();                         // Mac, next day
  for (const d of [a,b]) { expect(d.storage.get('kb_fsrs_vi')['w0001:r'][8]).toBe(1); expect(d.storage.get('kb_fsrs_vi')['w0001:l']).toBeDefined(); }
  b.offline(false);
  for (let i=0;i<3;i++) { await b.engine.syncNow(); await a.engine.syncNow(); }
  expect(b.local.logs()).toHaveLength(3); expect(a.local.logs()).toHaveLength(3);
  expect(a.storage.get('kb_fsrs_vi')['w0001:r'][8]).toBe(1);
  expect({ a: !!a.storage.get('kb_fsrs_vi')['w0001:l'], b: !!b.storage.get('kb_fsrs_vi')['w0001:l'],
    serverDeleted: s.rows().items.find(r=>r.item_id==='w0001:vi:l').deleted }).toEqual({ a:true, b:true, serverDeleted:false });
});
