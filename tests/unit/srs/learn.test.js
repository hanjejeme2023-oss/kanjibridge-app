import { beforeEach, describe, expect, it } from 'vitest';
import { at, DAY, MIN, seed, setup, wid } from './fixture.js';
import { grade } from '../../../src/app/srs/scheduler.js';
import { todayQueue } from '../../../src/app/srs/queue.js';
import { markKnown, getDay } from '../../../src/app/srs/today.js';
import {
  batchStatus, batchWarning, ffBatchesToday, ffLearnedToday, learnPool, nextBatchSize, startBatch, unfinishedKeys,
} from '../../../src/app/srs/learn.js';

process.env.TZ = 'America/New_York';

const NOW = at(2026, 12, 2, 9, 0);
const entries = Array.from({ length: 25 }, (_, i) => ({ id: wid(i + 1), traps: ['zh', 'vi'] }));
const keys = (rows) => rows.map((row) => row.id);
const fk = (i, lang = 'zh') => `${wid(i)}:${lang}:f`;
beforeEach(() => { setup(); });

describe('False friends: Learn batches (§7.1)', () => {
  it('takes the next 10 words in pool order, skipping words with an f card and Already know', () => {
    seed(fk(1), { due: NOW + 3 * DAY, last: NOW - DAY });
    markKnown(fk(2));
    expect(keys(learnPool('zh', entries, {})).slice(0, 3)).toEqual([wid(3), wid(4), wid(5)]);
    const batch = startBatch('zh', { entries, stats: {}, now: new Date(NOW) });
    expect(batch.keys).toEqual(Array.from({ length: 10 }, (_, i) => fk(i + 3)));
    expect(batch.b).toBe(1);
    expect(ffBatchesToday(new Date(NOW))).toBe(1);
    expect(ffLearnedToday('zh', new Date(NOW))).toBe(10);
    expect(ffLearnedToday('vi', new Date(NOW))).toBe(0);
  });

  it('orders like the old pool: misses first, then unseen before seen (kb_ffcard)', () => {
    const stats = { [`${wid(7)}:zh`]: { miss: 2, ok: 0 }, [`${wid(5)}:zh`]: { miss: 0, ok: 3 } };
    expect(keys(learnPool('zh', entries, stats)).slice(0, 3)).toEqual([wid(7), wid(1), wid(2)]);
  });

  it('puts unfinished cards first in the next session, then fills with new words', () => {
    seed(fk(20), { due: NOW + 10 * MIN, last: NOW, state: 1, reps: 1, S: 1 });
    seed(fk(21), { due: NOW + 5 * MIN, last: NOW, state: 1, reps: 1, S: 1 });
    expect(unfinishedKeys('zh')).toEqual([fk(21), fk(20)]);
    const batch = startBatch('zh', { entries, stats: {}, now: new Date(NOW) });
    expect(batch.keys.slice(0, 2)).toEqual([fk(21), fk(20)]);
    expect(batch.keys).toHaveLength(10);
    expect(batch.keys.slice(2)).toEqual(Array.from({ length: 8 }, (_, i) => fk(i + 1)));
  });

  it('has fewer words at the end of the pool, and no batch when nothing is left', () => {
    for (let i = 1; i <= 23; i++) seed(fk(i), { due: NOW + 3 * DAY, last: NOW - DAY });
    expect(nextBatchSize('zh', entries, {})).toBe(2);
    expect(startBatch('zh', { entries, stats: {}, now: new Date(NOW) }).keys).toEqual([fk(24), fk(25)]);
    for (let i = 24; i <= 25; i++) seed(fk(i), { due: NOW + 3 * DAY, last: NOW - DAY });
    expect(nextBatchSize('zh', entries, {})).toBe(0);
    expect(startBatch('zh', { entries, stats: {}, now: new Date(NOW) })).toBeNull();
  });

  it('warns when a third batch would start (over 20 words), never blocks', () => {
    expect(batchWarning(new Date(NOW))).toBe(false);
    startBatch('zh', { entries, stats: {}, now: new Date(NOW) });
    expect(batchWarning(new Date(NOW))).toBe(false);
    startBatch('zh', { entries, stats: {}, now: new Date(NOW) });
    expect(batchWarning(new Date(NOW))).toBe(true);
    expect(startBatch('zh', { entries, stats: {}, now: new Date(NOW) })).not.toBeNull();
    expect(ffBatchesToday(new Date(NOW))).toBe(3);
    expect(getDay(new Date(NOW)).ff.batches).toBe(3);
  });

  it('batch status: unseen cards, a due step, graduation after a 1 day interval, done with waiting cards', () => {
    const { keys: batch } = startBatch('zh', { entries, stats: {}, now: new Date(NOW), size: 3 });
    expect(batchStatus(batch, NOW)).toMatchObject({ total: 3, graduated: 0, next: batch[0], done: false });
    grade(batch[0], 4, { now: new Date(NOW) }); // Easy: Review, 8 days
    expect(batchStatus(batch, NOW)).toMatchObject({ graduated: 1, next: batch[1] });
    grade(batch[1], 3, { now: new Date(NOW) }); // Good: first learning step 10 min
    expect(batchStatus(batch, NOW)).toMatchObject({ graduated: 1, next: batch[2] });
    grade(batch[2], 3, { now: new Date(NOW) });
    const waiting = batchStatus(batch, NOW);
    expect(waiting).toMatchObject({ graduated: 1, next: null, waiting: 2, done: true });
    expect(batchStatus(batch, NOW + 11 * MIN).next).toBe(batch[1]);
    grade(batch[1], 3, { now: new Date(NOW + 11 * MIN) }); // second step passed: graduates (due 1 day or more)
    expect(batchStatus(batch, NOW + 11 * MIN)).toMatchObject({ graduated: 2, next: batch[2] });
  });

  it('never shows a waiting card early: the batch is done, and the waiting cards come first in the next batch (D48)', () => {
    const { keys: batch } = startBatch('zh', { entries, stats: {}, now: new Date(NOW) });
    batch.forEach((key, i) => grade(key, i < 2 ? 3 : 4, { now: new Date(NOW) })); // two Good (10 min step), eight Easy
    expect(batchStatus(batch, NOW + 9 * MIN)).toMatchObject({ graduated: 8, next: null, waiting: 2, done: true });
    const next = startBatch('zh', { entries, stats: {}, now: new Date(NOW + MIN) });
    expect(next.keys).toEqual([batch[0], batch[1], ...Array.from({ length: 8 }, (_, i) => fk(i + 11))]);
    expect(batchStatus(next.keys, NOW + MIN).next).toBe(fk(11)); // not due yet: an unseen word meanwhile
    expect(batchStatus(next.keys, NOW + 11 * MIN).next).toBe(batch[0]); // due: before the unseen words
  });

  it('a card started today stays out of the Cards tab until tomorrow, then it is reviewed there', () => {
    const { keys: batch } = startBatch('zh', { entries, stats: {}, now: new Date(NOW), size: 1 });
    grade(batch[0], 4, { now: new Date(NOW) });
    expect(todayQueue('zh', { now: NOW + 3600000 }).some((item) => item.key === batch[0])).toBe(false);
    const tomorrow = at(2026, 12, 10, 9, 0);
    expect(todayQueue('zh', { now: tomorrow }).some((item) => item.key === batch[0] && item.type === 'f')).toBe(true);
  });
});
