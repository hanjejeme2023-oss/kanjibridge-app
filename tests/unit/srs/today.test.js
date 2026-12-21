import { beforeEach, describe, expect, it } from 'vitest';
import { at, DAY, MIN, seed, setup, wid } from './fixture.js';
import { todayQueue } from '../../../src/app/srs/queue.js';
import {
  getDay, introduce, knownList, markKnown, restoreKnown, skippedList, skipToday, undoSkip,
} from '../../../src/app/srs/today.js';
import { grade } from '../../../src/app/srs/scheduler.js';
import { setNewPerDay } from '../../../src/app/srs/config.js';

process.env.TZ = 'America/New_York';

const NOW = at(2026, 12, 2, 9, 0);
const words = (items) => items.map((i) => i.wordId);
let env;
beforeEach(() => { env = setup(); });

describe('Already know (SRS-22)', () => {
  it('never queues a known card, and Restore returns it', () => {
    seed(`${wid(1)}:vi:r`, { due: NOW - DAY, last: NOW - 10 * DAY, ivl: 8 });
    expect(markKnown(`${wid(1)}:vi:r`)).toBe(true);
    expect(markKnown(`${wid(2)}:vi:r`)).toBe(true);
    const q = todayQueue('vi', { now: NOW });
    expect(words(q)).not.toContain(wid(1));
    expect(words(q)).not.toContain(wid(2));
    expect(knownList('vi')).toEqual([`${wid(1)}:vi:r`, `${wid(2)}:vi:r`]);
    expect(knownList('zh')).toEqual([]);
    expect(restoreKnown(`${wid(1)}:vi:r`)).toBe(true);
    expect(restoreKnown(`${wid(2)}:vi:r`)).toBe(true);
    const back = todayQueue('vi', { now: NOW });
    expect(back[0].wordId).toBe(wid(1)); // a restored learned card keeps its record and is due
    expect(back[0].kind).toBe('review');
    expect(back[1].wordId).toBe(wid(2)); // a restored new card is new again
    expect(back[1].kind).toBe('new');
    expect(env.storage.json('kb_srs_known')).toEqual([]);
  });

  it('keeps the card record unchanged', () => {
    const arr = seed(`${wid(1)}:vi:r`, { due: NOW - DAY, last: NOW - 10 * DAY, ivl: 8 });
    markKnown(`${wid(1)}:vi:r`);
    expect(env.storage.json('kb_fsrs_vi')).toEqual({ [`${wid(1)}:r`]: arr });
  });

  it('does not use a new-card place (D47): the next words fill today\'s 10 places', () => {
    for (const i of [1, 2, 3]) { introduce('vi', wid(i), NOW); markKnown(`${wid(i)}:vi:r`); }
    expect(words(todayQueue('vi', { now: NOW }))).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map(wid));
    // Places of words really learned today stay used.
    for (const i of [4, 5]) { introduce('vi', wid(i), NOW); grade(`${wid(i)}:vi:r`, 4, { now: new Date(NOW) }); }
    expect(words(todayQueue('vi', { now: NOW + MIN }))).toEqual([6, 7, 8, 9, 10, 11, 12, 13].map(wid));
    // The other language is not affected.
    expect(todayQueue('zh', { now: NOW })).toHaveLength(10);
  });

  it('shows a word restored the same day again today, even when the places are full (as Undo of Skip today)', () => {
    introduce('vi', wid(1), NOW);
    markKnown(`${wid(1)}:vi:r`);
    for (let i = 2; i <= 11; i++) introduce('vi', wid(i), NOW);
    expect(words(todayQueue('vi', { now: NOW }))).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(wid));
    restoreKnown(`${wid(1)}:vi:r`);
    expect(words(todayQueue('vi', { now: NOW }))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(wid));
  });
});

describe('Skip today (D37)', () => {
  it('leaves today\'s queue and comes back the next day', () => {
    seed(`${wid(1)}:vi:r`, { due: NOW - DAY, last: NOW - 10 * DAY, ivl: 8 });
    skipToday(`${wid(1)}:vi:r`, NOW);
    expect(words(todayQueue('vi', { now: NOW }))).not.toContain(wid(1));
    expect(words(todayQueue('vi', { now: NOW + DAY }))[0]).toBe(wid(1));
  });

  it('does not use a new-card place for a skipped new card, which is the first new card the next day', () => {
    introduce('vi', wid(1), NOW);
    skipToday(`${wid(1)}:vi:r`, NOW);
    const q = todayQueue('vi', { now: NOW });
    expect(q).toHaveLength(10);
    expect(words(q)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(wid));
    expect(words(todayQueue('vi', { now: NOW + DAY }))[0]).toBe(wid(1));
  });

  it('lists today\'s skipped cards per language in skip order', () => {
    skipToday(`${wid(3)}:vi:r`, NOW);
    skipToday(`${wid(1)}:zh:r`, NOW);
    skipToday(`${wid(2)}:vi:l`, NOW);
    expect(skippedList('vi', NOW)).toEqual([`${wid(3)}:vi:r`, `${wid(2)}:vi:l`]);
    expect(skippedList('zh', NOW)).toEqual([`${wid(1)}:zh:r`]);
  });

  it('undoes at 09:00 and at 03:59 the next calendar day (same study day)', () => {
    seed(`${wid(1)}:vi:r`, { due: NOW - DAY, last: NOW - 10 * DAY, ivl: 8 });
    seed(`${wid(2)}:vi:r`, { due: NOW - DAY, last: NOW - 10 * DAY, ivl: 8 });
    skipToday(`${wid(1)}:vi:r`, NOW);
    skipToday(`${wid(2)}:vi:r`, NOW);
    expect(undoSkip(`${wid(1)}:vi:r`, at(2026, 12, 2, 9, 0))).toBe(true);
    expect(words(todayQueue('vi', { now: NOW }))).toContain(wid(1));
    const late = at(2026, 12, 3, 3, 59);
    expect(words(todayQueue('vi', { now: late }))).not.toContain(wid(2));
    expect(undoSkip(`${wid(2)}:vi:r`, late)).toBe(true);
    expect(words(todayQueue('vi', { now: late }))).toContain(wid(2));
  });

  it('does nothing after 04:00, when the card is in the queue anyway and the list is empty', () => {
    seed(`${wid(1)}:vi:r`, { due: NOW - DAY, last: NOW - 10 * DAY, ivl: 8 });
    skipToday(`${wid(1)}:vi:r`, NOW);
    const next = at(2026, 12, 3, 4, 0);
    expect(skippedList('vi', next)).toEqual([]);
    expect(undoSkip(`${wid(1)}:vi:r`, next)).toBe(false);
    expect(words(todayQueue('vi', { now: next }))).toContain(wid(1));
    expect(getDay(next).day).toBe('2026-12-03');
  });

  it('shows an undone new card even when today\'s places are full', () => {
    for (let i = 1; i <= 10; i++) introduce('vi', wid(i), NOW);
    skipToday(`${wid(1)}:vi:r`, NOW);
    let q = todayQueue('vi', { now: NOW });
    expect(words(q)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(wid));
    introduce('vi', wid(11), NOW);
    undoSkip(`${wid(1)}:vi:r`, NOW);
    q = todayQueue('vi', { now: NOW });
    expect(words(q)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(wid));
  });

  it('keeps the skipped list per day in kb_srs_day', () => {
    skipToday(`${wid(1)}:vi:r`, NOW);
    expect(env.storage.json('kb_srs_day')).toMatchObject({ day: '2026-12-02', vi: { skipped: [`${wid(1)}:vi:r`] } });
  });
});

describe('kb_srs_day reading (§3.8)', () => {
  it('treats null, wrong shapes and other days as a new empty day', () => {
    for (const raw of ['null', '[]', '{"day":"2026-12-01"}', '{bad']) {
      env.storage.setItem('kb_srs_day', raw);
      expect(getDay(NOW)).toEqual({
        day: '2026-12-02', zh: { new: [], extra: 0, base: 0, skipped: [] }, vi: { new: [], extra: 0, base: 0, skipped: [] }, ff: { batches: 0, items: [], new: [] },
      });
    }
  });

  it('drops malformed parts of today\'s record', () => {
    env.storage.setItem('kb_srs_day', JSON.stringify({ day: '2026-12-02', vi: { new: ['w0001', 5, null], extra: -2, skipped: ['w0001:zh:r', 'w0002:vi:r'] } }));
    expect(getDay(NOW).vi).toEqual({ new: ['w0001'], extra: 0, base: 0, skipped: ['w0002:vi:r'] });
  });

  it('treats a null known list as empty', () => {
    env.storage.setItem('kb_srs_known', 'null');
    expect(knownList('vi')).toEqual([]);
    expect(todayQueue('vi', { now: NOW })).toHaveLength(10);
  });
});

describe('a new card placeholder test mode', () => {
  it('uses the main mode by default', () => {
    setNewPerDay('main', 'zh', 15);
    expect(todayQueue('zh', { now: NOW + MIN })).toHaveLength(15);
  });
});
