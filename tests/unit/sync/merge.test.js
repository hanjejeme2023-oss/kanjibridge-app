import { expect, it } from 'vitest';
import { firstAction, mergeDaily, mergeLog, rebuildCard, cursorAfter } from '../../../src/sync/merge.js';
import { replaySm2, replayCard } from '../../../src/srs/replay.js';
import { createScheduler } from '../../../src/srs/sm2.js';
import { toArray } from '../../../src/app/srs/store.js';
import { emptyDay, newPlacesLeft } from '../../../src/app/srs/today.js';
import { setup } from '../srs/fixture.js';

for (const local of [false,true]) for (const remote of [false,true]) for (const switched of [false,true])
  it(`first sign-in local=${local} remote=${remote} switched=${switched}`, () => {
    expect(firstAction({local,remote,switched})).toBe(switched || (local && remote) ? 'choose' : local ? 'local' : remote ? 'server' : 'empty');
  });
it('tombstones win even with an older server timestamp', () => {
  const a = { log_id: 'a', deleted: false, payload: [1], updated_at: '2026-02-01' };
  const b = { ...a, deleted: true, updated_at: '2026-01-01' };
  expect(mergeLog(a,b).deleted).toBe(true); expect(mergeLog(b,a).deleted).toBe(true);
  expect(mergeLog(b,a).payload).toEqual([1]);
});
it('same-day counters union identities and take numeric maxima without opening new places', () => {
  setup();
  const a = emptyDay('2026-12-21'), b = emptyDay('2026-12-21');
  a.vi.new = ['w1','w2']; b.vi.new = ['w2','w3']; a.vi.extra = 5; b.vi.extra = 5;
  a.ff = { batches: 2, items: ['a'], new: ['b'] }; b.ff = { batches: 1, items: ['b'], new: ['a'] };
  const merged = mergeDaily(a,b);
  expect(merged.vi.new).toEqual(['w1','w2','w3']); expect(merged.vi.extra).toBe(5);
  expect(newPlacesLeft('vi',merged.vi)).toBeLessThanOrEqual(Math.min(newPlacesLeft('vi',a.vi),newPlacesLeft('vi',b.vi)));
  expect(merged.ff).toEqual({ batches: 2, items: ['a','b'], new: ['a','b'] });
  expect(mergeDaily(a,emptyDay('2026-12-22')).day).toBe('2026-12-22');
});
it('replay equals an unconflicted stored card exactly, including deterministic fuzz', () => {
  const key = 'w0001:vi:r', answer = createScheduler().answerCard;
  let card; const logs = {};
  for (let i = 0; i < 10; i++) {
    const at = card?.due || Date.UTC(2026,11,21,3), rating = i % 4 + 1;
    ({card} = answer(card,key,rating,at));
    logs[i] = { log_id: String(i), card_key: key, reviewed_at: new Date(at).toISOString(), payload:[at,999,rating], deleted:false };
  }
  expect(rebuildCard(key,logs,{})).toEqual(toArray(card));
  expect(rebuildCard(key,Object.fromEntries(Object.entries(logs).reverse()),{})).toEqual(toArray(card));
});
it('ties sort by UUID and a deleted review is excluded', () => {
  const at = Date.UTC(2026,11,21), key = 'w0001:vi:r';
  const log = (id,rating,deleted=false) => ({ log_id:id, card_key:key, reviewed_at:new Date(at).toISOString(), payload:[at,0,rating],deleted });
  const a = { z:log('z',4), a:log('a',1), b:log('b',3,true) };
  const answer = createScheduler().answerCard;
  const first = answer(undefined,key,1,at).card, second = answer(first,key,4,at).card;
  expect(rebuildCard(key,a,{})).toEqual(toArray(second));
  expect(rebuildCard(key,{b:a.b},{})).toBeNull();
});
it('cursors use latest server time, never device review time, and do not go backwards', () => {
  expect(cursorAfter('2026-01-02',[{updated_at:'2026-01-01'}])).toBe('2026-01-02');
  expect(cursorAfter(null,[{updated_at:'2026-01-03'},{updated_at:'2026-01-01'}])).toBe('2026-01-03');
});

it('the D87 row API and sync event API share identical pure SM-2 replay', () => {
  const key='w0001:vi:r',at=Date.UTC(2026,11,21),rows=[3,3,4,1,3].map((rating,i)=>[at+i*86400000,0,rating,1,0,0,0,0]);
  const events=rows.map((r,i)=>({id:String(i),at:r[0],rating:r[2]}));
  expect(replaySm2(key,rows.toReversed())).toEqual(replayCard(key,events.toReversed()).card);
  expect(replaySm2(key,[])).toMatchObject({reps:0,state:0});
});
