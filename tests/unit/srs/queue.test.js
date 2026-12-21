import { beforeEach, describe, expect, it } from 'vitest';
import { Rating, State } from '../../../src/srs/sm2.js';
import { at, DAY, MIN, seed, setup, wid } from './fixture.js';
import { buildQueue, REVIEW_CAP, todayQueue, togetherQueue } from '../../../src/app/srs/queue.js';
import { grade } from '../../../src/app/srs/scheduler.js';
import { getCard, resetStoreCache } from '../../../src/app/srs/store.js';
import { addExtraNew, introduce } from '../../../src/app/srs/today.js';
import { deck, saveDeck, setNewPerDay } from '../../../src/app/srs/config.js';
import { nextDayStart } from '../../../src/app/srs/day.js';

process.env.TZ = 'America/New_York';

const NOW = at(2026, 12, 2, 9, 0);
const kinds = (items) => items.map((i) => i.kind);
const keys = (items) => items.map((i) => i.key);

let env;
beforeEach(() => { env = setup(); });

describe('review cap (§5.1 item 2)', () => {
  // 250 reviews due today; timestamps grow with i.
  const seed250 = () => {
    for (let i = 1; i <= 250; i++) seed(`${wid(i)}:vi:r`, { due: NOW - DAY + i*MIN, last: NOW - 30 * DAY, ivl: i / 10 });
  };

  it('takes 200 of 250 due reviews, earliest due first', () => {
    seed250();
    setNewPerDay('main', 'vi', 0);
    const q = buildQueue('vi', { now: NOW });
    const reviews = q.items.filter((i) => i.kind === 'review');
    expect(reviews).toHaveLength(REVIEW_CAP);
    expect(q.overCap).toBe(50);
    expect(reviews.map((i) => i.wordId)).toEqual(Array.from({ length: 200 }, (_, i) => wid(i + 1)));
    for (let i = 1; i < reviews.length; i++) expect(reviews[i].due).toBeGreaterThanOrEqual(reviews[i - 1].due);
  });

  it('counts reviews done today, and the rest compete again the next day, earliest due first', () => {
    seed250();
    setNewPerDay('main', 'vi', 0);
    // The learner reviews the 200 shown cards today (due again in 30 days).
    for (let i = 1; i <= 200; i++) seed(`${wid(i)}:vi:r`, { due: NOW + 30 * DAY, last: NOW, ivl: 30 });
    expect(todayQueue('vi', { now: NOW + MIN })).toHaveLength(0);
    // Next day: the 50 left are due, earliest due first.
    const next = todayQueue('vi', { now: NOW + DAY });
    expect(next.map((i) => i.wordId)).toEqual(Array.from({ length: 50 }, (_, i) => wid(i + 201)));
  });

  it('does not cap learning cards or new cards', () => {
    seed250();
    for (let i = 251; i <= 255; i++) seed(`${wid(i)}:vi:r`, { due: NOW - MIN, last: NOW - DAY, ivl: 0.2, state: State.Relearning });
    const q = todayQueue('vi', { now: NOW });
    expect(q.filter((i) => i.kind === 'learning')).toHaveLength(5);
    expect(q.filter((i) => i.kind === 'review')).toHaveLength(200);
    expect(q.filter((i) => i.kind === 'new')).toHaveLength(10);
    expect(kinds(q.slice(0, 5))).toEqual(Array(5).fill('learning'));
  });

  it('caps each language separately', () => {
    for (let i = 1; i <= 250; i++) {
      seed(`${wid(i)}:vi:r`, { due: NOW - DAY, last: NOW - 30 * DAY, ivl: 5 });
      seed(`${wid(i)}:zh:r`, { due: NOW - DAY, last: NOW - 30 * DAY, ivl: 5 });
    }
    expect(todayQueue('vi', { now: NOW }).filter((i) => i.kind === 'review')).toHaveLength(200);
    expect(todayQueue('zh', { now: NOW }).filter((i) => i.kind === 'review')).toHaveLength(200);
  });
});

describe('siblings (§5.5)', () => {
  beforeEach(() => setNewPerDay('main', 'vi', 0));

  it('shows one of the reading and listening cards due the same day and holds the other to the next day', () => {
    seed(`${wid(1)}:vi:r`, { due: NOW - DAY, last: NOW - 20 * DAY, ivl: 5, born: true });
    seed(`${wid(1)}:vi:l`, { due: NOW - 2 * DAY, last: NOW - 10 * DAY, ivl: 8 });
    const q = buildQueue('vi', { now: NOW });
    expect(keys(q.items)).toEqual([`${wid(1)}:vi:l`]);
    expect(q.heldBySibling).toBe(1);
    grade(q.items[0].key, Rating.Good, { now: new Date(NOW) });
    expect(keys(todayQueue('vi', { now: NOW + MIN }))).toEqual([]);
    expect(keys(todayQueue('vi', { now: NOW + DAY }))).toEqual([`${wid(1)}:vi:r`]);
  });

  it('holds a card whose sibling was graded today', () => {
    seed(`${wid(1)}:vi:r`, { due: NOW + 9 * DAY, last: NOW - 60 * MIN, ivl: 9, born: true });
    seed(`${wid(1)}:vi:l`, { due: NOW - DAY, last: NOW - 10 * DAY, ivl: 8 });
    expect(todayQueue('vi', { now: NOW })).toEqual([]);
    expect(keys(todayQueue('vi', { now: NOW + DAY }))).toEqual([`${wid(1)}:vi:l`]);
  });

  it('does not hold the learning steps of the card started today', () => {
    seed(`${wid(1)}:vi:l`, { due: NOW - DAY, last: NOW - 10 * DAY, ivl: 8 });
    seed(`${wid(1)}:vi:r`, { due: NOW - DAY, last: NOW - 20 * DAY, ivl: 5, born: true });
    grade(`${wid(1)}:vi:r`, Rating.Again, { now: new Date(NOW) });
    const q = todayQueue('vi', { now: NOW + 11 * MIN });
    expect(keys(q)).toEqual([`${wid(1)}:vi:r`]);
    expect(q[0].kind).toBe('learning');
  });

  it('keeps different languages independent', () => {
    seed(`${wid(1)}:vi:r`, { due: NOW - DAY, last: NOW - 20 * DAY, ivl: 5 });
    seed(`${wid(1)}:zh:r`, { due: NOW - DAY, last: NOW - 20 * DAY, ivl: 5 });
    setNewPerDay('main', 'zh', 0);
    expect(keys(todayQueue('vi', { now: NOW }))).toEqual([`${wid(1)}:vi:r`]);
    expect(keys(todayQueue('zh', { now: NOW }))).toEqual([`${wid(1)}:zh:r`]);
  });

  it('holds a new reading card while its false-friend card is due', () => {
    setNewPerDay('main', 'vi', 1);
    seed(`${wid(1)}:vi:f`, { due: NOW - DAY, last: NOW - 5 * DAY, ivl: 4 });
    expect(keys(todayQueue('vi', { now: NOW }))).toEqual([`${wid(1)}:vi:f`, `${wid(2)}:vi:r`]);
  });
});

describe('listening card birth (§5.6)', () => {
  it('creates one listening card due the next study day when the interval crosses 7 days', () => {
    seed(`${wid(1)}:vi:r`, { due: NOW, last: NOW - 3 * DAY, ivl: 3 });
    const { card, born } = grade(`${wid(1)}:vi:r`, Rating.Good, { now: new Date(NOW) });
    expect(card.ivl).toBeGreaterThanOrEqual(7);
    expect(born).toBe(true);
    const l = getCard(`${wid(1)}:vi:l`);
    expect(l[3]).toBe(State.New);
    expect(l[0] * MIN).toBe(nextDayStart(NOW));
    expect(getCard(`${wid(1)}:vi:r`)[8]).toBe(1);
    // Not today, but the next study day, as a review (not a new card).
    expect(todayQueue('vi', { now: NOW + MIN }).some((i) => i.type === 'l')).toBe(false);
    const next = todayQueue('vi', { now: nextDayStart(NOW) + MIN });
    expect(next.filter((i) => i.type === 'l').map((i) => i.kind)).toEqual(['born']);
    expect(next.filter((i) => i.kind === 'new')).toHaveLength(10);
  });

  it('does not create another after a lapse and a second crossing', () => {
    seed(`${wid(1)}:vi:r`, { due: NOW, last: NOW - 3 * DAY, ivl: 3 });
    grade(`${wid(1)}:vi:r`, Rating.Good, { now: new Date(NOW) });
    const first = JSON.stringify(getCard(`${wid(1)}:vi:l`));
    let t = getCard(`${wid(1)}:vi:r`)[0] * MIN;
    grade(`${wid(1)}:vi:r`, Rating.Again, { now: new Date(t) });
    for (let i = 0; i < 6; i++) {
      t = Math.max(t + MIN, getCard(`${wid(1)}:vi:r`)[0] * MIN);
      grade(`${wid(1)}:vi:r`, Rating.Good, { now: new Date(t) });
    }
    expect(getCard(`${wid(1)}:vi:r`)[1]).toBeGreaterThanOrEqual(7);
    expect(JSON.stringify(getCard(`${wid(1)}:vi:l`))).toBe(first);
  });

  it('gives a migrated card its listening card only at its next review', () => {
    seed(`${wid(1)}:vi:r`, { due: NOW, last: NOW - 30 * DAY + 3600000, ivl: 30, reps: 5 });
    expect(getCard(`${wid(1)}:vi:l`)).toBeNull();
    expect(todayQueue('vi', { now: NOW }).some((i) => i.type === 'l')).toBe(false);
    grade(`${wid(1)}:vi:r`, Rating.Good, { now: new Date(NOW) });
    expect(getCard(`${wid(1)}:vi:l`)).not.toBeNull();
  });
});

describe('new cards (§5.1 item 5)', () => {
  it('offers 10 per language', () => {
    expect(todayQueue('vi', { now: NOW }).filter((i) => i.kind === 'new')).toHaveLength(10);
    expect(todayQueue('zh', { now: NOW }).filter((i) => i.kind === 'new')).toHaveLength(10);
  });

  it('adds 5 places each time "5 more" is used', () => {
    addExtraNew('vi', 5, NOW);
    expect(todayQueue('vi', { now: NOW })).toHaveLength(15);
    addExtraNew('vi', 5, NOW);
    expect(todayQueue('vi', { now: NOW })).toHaveLength(20);
    expect(todayQueue('zh', { now: NOW })).toHaveLength(10);
  });

  it('keeps introduced cards after a reload until graded', () => {
    introduce('vi', wid(5), NOW);
    introduce('vi', wid(9), NOW);
    resetStoreCache();
    const q = todayQueue('vi', { now: NOW + MIN });
    expect(q.slice(0, 2).map((i) => i.wordId)).toEqual([wid(5), wid(9)]);
    expect(q).toHaveLength(10);
    grade(`${wid(5)}:vi:r`, Rating.Easy, { now: new Date(NOW + MIN) });
    const after = todayQueue('vi', { now: NOW + 2 * MIN });
    expect(after.some((i) => i.wordId === wid(5))).toBe(false);
    expect(after.filter((i) => i.kind === 'new')).toHaveLength(9);
  });

  it('shows no more new cards when the setting is lowered below the number introduced', () => {
    for (let i = 1; i <= 6; i++) introduce('vi', wid(i), NOW);
    setNewPerDay('main', 'vi', 5);
    const q = todayQueue('vi', { now: NOW });
    expect(q.map((i) => i.wordId)).toEqual([1, 2, 3, 4, 5, 6].map(wid));
    for (let i = 1; i <= 6; i++) grade(`${wid(i)}:vi:r`, Rating.Easy, { now: new Date(NOW) });
    expect(todayQueue('vi', { now: NOW + MIN })).toEqual([]);
  });

  it('keeps the per-mode values independent', () => {
    setNewPerDay('main', 'vi', 5);
    setNewPerDay('test', 'vi', 20);
    expect(todayQueue('vi', { now: NOW })).toHaveLength(5);
    expect(todayQueue('vi', { now: NOW, mode: 'test' })).toHaveLength(20);
    expect(todayQueue('zh', { now: NOW, mode: 'test' })).toHaveLength(10);
  });

  it('adds custom words at the end of the order, only where the word has that reading', () => {
    env = setup({ words: 3, only: { w0003: 'vi' } });
    env.custom.push('x1');
    setNewPerDay('main', 'vi', 30);
    setNewPerDay('main', 'zh', 30);
    expect(todayQueue('vi', { now: NOW }).map((i) => i.wordId)).toEqual(['w0001', 'w0002', 'w0003', 'x1']);
    expect(todayQueue('zh', { now: NOW }).map((i) => i.wordId)).toEqual(['w0001', 'w0002', 'x1']);
  });
});

describe('order while studying (§5.2)', () => {
  it('puts due learning steps first, then reviews, then new cards, then learning cards waiting later today', () => {
    setNewPerDay('main', 'vi', 1);
    seed(`${wid(1)}:vi:r`, { due: NOW - DAY, last: NOW - 20 * DAY, ivl: 5 });
    seed(`${wid(2)}:vi:r`, { due: NOW - MIN, last: NOW - 11 * MIN, ivl: 0.2, state: State.Learning, step: 1, reps: 1 });
    seed(`${wid(3)}:vi:r`, { due: NOW + 5 * MIN, last: NOW - 5 * MIN, ivl: 0.2, state: State.Learning, step: 1, reps: 1 });
    const q = todayQueue('vi', { now: NOW });
    expect(q.map((i) => [i.wordId, i.kind])).toEqual([[wid(2), 'learning'], [wid(1), 'review'], [wid(4), 'new'], [wid(3), 'learning']]);
  });

  it('is done when nothing is due now and no learning card waits', () => {
    setNewPerDay('main', 'vi', 0);
    seed(`${wid(1)}:vi:r`, { due: NOW + 5 * MIN, last: NOW - 5 * MIN, ivl: 0.2, state: State.Learning, step: 1, reps: 1 });
    expect(todayQueue('vi', { now: NOW })).toHaveLength(1);
    seed(`${wid(1)}:vi:r`, { due: NOW + 2 * DAY, last: NOW, ivl: 2 });
    expect(todayQueue('vi', { now: NOW })).toHaveLength(0);
  });
});

describe('no voice (§5.5)', () => {
  it('leaves listening cards out of the queue and the counts while no voice exists', () => {
    setNewPerDay('main', 'vi', 0);
    seed(`${wid(1)}:vi:l`, { due: NOW - DAY, last: NOW - 10 * DAY, ivl: 8 });
    seed(`${wid(2)}:vi:r`, { due: NOW - DAY, last: NOW - 10 * DAY, ivl: 8 });
    env.voices.vi = false;
    const q = buildQueue('vi', { now: NOW });
    expect(keys(q.items)).toEqual([`${wid(2)}:vi:r`]);
    expect(q.hidden.noVoice).toBe(1);
    env.voices.vi = true;
    expect(keys(todayQueue('vi', { now: NOW })).sort()).toEqual([`${wid(1)}:vi:l`, `${wid(2)}:vi:r`]);
  });
});

describe('Together (§5.7)', () => {
  it('alternates strictly between the languages when both have cards', () => {
    const q = togetherQueue({ now: NOW });
    expect(q).toHaveLength(20);
    expect(q.map((i) => i.lang)).toEqual(Array.from({ length: 20 }, (_, i) => (i % 2 ? 'zh' : 'vi')));
    expect(togetherQueue({ now: NOW, last: 'vi' })[0].lang).toBe('zh');
    expect(togetherQueue({ now: NOW, last: 'zh' })[0].lang).toBe('vi');
  });

  it('puts due learning steps first, from either language', () => {
    seed(`${wid(50)}:zh:r`, { due: NOW - MIN, last: NOW - 2 * MIN, ivl: 0.2, state: State.Learning, step: 1, reps: 1 });
    const q = togetherQueue({ now: NOW });
    expect(q[0].key).toBe(`${wid(50)}:zh:r`);
    expect(q.slice(1, 5).map((i) => i.lang)).toEqual(['vi', 'zh', 'vi', 'zh']);
  });

  it('continues with the other language when one is done', () => {
    setNewPerDay('main', 'zh', 2);
    const q = togetherQueue({ now: NOW });
    expect(q.map((i) => i.lang)).toEqual(['vi', 'zh', 'vi', 'zh', ...Array(8).fill('vi')]);
  });

  it('keeps the settings per language', () => {
    setNewPerDay('main', 'zh', 5);
    addExtraNew('vi', 5, NOW);
    const q = togetherQueue({ now: NOW });
    expect(q.filter((i) => i.lang === 'zh')).toHaveLength(5);
    expect(q.filter((i) => i.lang === 'vi')).toHaveLength(15);
  });
});

it('uses the configured review limit and shuffles ties consistently within a day', () => {
  saveDeck({...deck(),reviewLimit:4},{vi:0});
  for (let i=1;i<=10;i++) seed(`${wid(i)}:vi:r`,{due:NOW,last:NOW-DAY});
  const first = keys(todayQueue('vi',{now:NOW}));
  expect(first).toHaveLength(4);
  resetStoreCache();
  expect(keys(todayQueue('vi',{now:NOW+MIN}))).toEqual(first);
  expect(keys(todayQueue('vi',{now:NOW+DAY}))).not.toEqual(first);
});
