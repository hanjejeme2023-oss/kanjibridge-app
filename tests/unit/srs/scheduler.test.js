import { beforeEach, expect, it } from 'vitest';
import { setup, seed } from './fixture.js';
import { grade, preview, memory, isMastered } from '../../../src/app/srs/scheduler.js';
import { deck, saveDeck } from '../../../src/app/srs/config.js';
import { getCard, readLog } from '../../../src/app/srs/store.js';
import { answerCard } from '../../../src/srs/sm2.js';
const now = new Date(2026,11,1,12).getTime();
const key = 'w0001:vi:r';
beforeEach(() => { setup(); });

for (const state of [0,1,2,3]) for (const rating of [1,2,3,4]) {
  it(`state ${state}, rating ${rating}: preview, log and persisted card agree`, () => {
    if (state) seed(key,{state,due:now,last:now-86400000,step:1});
    const expected = answerCard(memory(key),key,rating,now);
    const shown = preview(key, now);
    const {card,intervalMs,log} = grade(key,rating,{now,duration:1.233});
    expect(intervalMs).toBe(shown[rating-1]);
    expect(card.ivl).toBe(expected.card.ivl);
    expect(getCard(key)[4]).toBe(card.reps);
    const e = expected.entry;
    expect(log.entry).toEqual([now,0,rating,1233,e.ivl,e.lastIvl,e.ease,e.type]);
    expect(readLog().months['2026-12']).toEqual([log.entry]);
  });
}
it('changes deck options without reloading', () => {
  expect(preview(key,now).slice(0,3)).toEqual([60000,330000,600000]);
  expect(saveDeck({...deck(),learningSteps:[2,20]})).toBe(true);
  expect(preview(key,now)[2]).toBe(1200000);
});
it('rejects invalid grades and keys', () => {
  expect(()=>grade(key,5,{now})).toThrow();
  expect(()=>grade('bad',1,{now})).toThrow();
});
it('matures at 21 days', () => {
  expect(isMastered([0,20])).toBe(false);
  expect(isMastered([0,21])).toBe(true);
});
