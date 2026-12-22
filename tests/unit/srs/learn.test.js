import { beforeEach, describe, expect, it } from 'vitest';
import { at, DAY, MIN, seed, setup, wid } from './fixture.js';
import { grade } from '../../../src/app/srs/scheduler.js';
import { todayQueue } from '../../../src/app/srs/queue.js';
import { markKnown, getDay } from '../../../src/app/srs/today.js';
import {
  batchPosition, batchStatus, batchWarning, ffBatchesToday, ffLearnedToday, learnPool, markGraded, nextBatchSize, startBatch, unfinishedKeys, waitingCount,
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

  it('takes the unfinished words that are due now first, then fills with new words; waiting words are not taken (D49)', () => {
    seed(fk(20), { due: NOW, last: NOW - 10 * MIN, state: 1, reps: 1, ivl: 1 });
    seed(fk(21), { due: NOW - 5 * MIN, last: NOW - 15 * MIN, state: 1, reps: 1, ivl: 1 });
    seed(fk(22), { due: NOW + MIN, last: NOW, state: 1, reps: 1, ivl: 1 });
    expect(unfinishedKeys('zh')).toEqual([fk(21), fk(20), fk(22)]);
    expect(waitingCount('zh', NOW)).toBe(1);
    const batch = startBatch('zh', { entries, stats: {}, now: new Date(NOW) });
    expect(batch.keys).toEqual([fk(21), fk(20), ...Array.from({ length: 8 }, (_, i) => fk(i + 1))]);
    expect(batchStatus(batch.keys, NOW).next).toBe(fk(21));
  });

  it('after 10 × Good the next press gives 10 new words at once, and the first 10 come back when they are due (G3-F4, D49)', () => {
    const first = startBatch('zh', { entries, stats: {}, now: new Date(NOW) });
    for (const key of first.keys) grade(key, 3, { now: new Date(NOW) });
    expect(batchStatus(first.keys, NOW)).toMatchObject({ done: true, waiting: 10 });
    expect(nextBatchSize('zh', entries, {}, NOW + MIN)).toBe(10);
    const second = startBatch('zh', { entries, stats: {}, now: new Date(NOW + MIN) });
    expect(second.keys).toEqual(Array.from({ length: 10 }, (_, i) => fk(i + 11)));
    expect(batchStatus(second.keys, NOW + MIN).next).toBe(fk(11));
    for (const key of second.keys) grade(key, 4, { now: new Date(NOW + 2 * MIN) });
    expect(startBatch('zh', { entries, stats: {}, now: new Date(NOW + 13 * MIN) }).keys.sort(), 'the 10 due words').toEqual(first.keys.slice().sort());
  });

  it('a press never starts a batch without a card: nothing due and no new word left (G3-F4)', () => {
    const few = entries.slice(0, 3);
    const { keys: batch } = startBatch('zh', { entries: few, stats: {}, now: new Date(NOW) });
    for (const key of batch) grade(key, 3, { now: new Date(NOW) });
    expect(nextBatchSize('zh', few, {}, NOW + MIN)).toBe(0);
    expect(startBatch('zh', { entries: few, stats: {}, now: new Date(NOW + MIN) })).toBeNull();
    expect(ffBatchesToday(new Date(NOW))).toBe(1);
    expect(waitingCount('zh', NOW + MIN)).toBe(3);
    expect(nextBatchSize('zh', few, {}, NOW + 13 * MIN)).toBe(3);
  });

  it('the position moves forward with each word of the batch, not with repeats (D50)', () => {
    const batch = startBatch('zh', { entries, stats: {}, now: new Date(NOW) });
    const seen = [];
    for (let i = 0; i < 10; i++) {
      seen.push(batchPosition(batch));
      const { next } = batchStatus(batch.keys, NOW);
      grade(next, 3, { now: new Date(NOW) });
      markGraded(batch, next);
    }
    expect(seen).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(batchPosition(batch), 'at most the size of the batch').toBe(10);
    markGraded(batch, batch.keys[0]);
    expect(batchPosition(batch)).toBe(10);
    const third = startBatch('vi', { entries, stats: {}, now: new Date(NOW) });
    markGraded(third, third.keys[0]); markGraded(third, third.keys[0]);
    expect(batchPosition(third), 'a word that comes back does not count twice').toBe(2);
  });

  it('has fewer words at the end of the pool, and no batch when nothing is left', () => {
    for (let i = 1; i <= 23; i++) seed(fk(i), { due: NOW + 3 * DAY, last: NOW - DAY });
    expect(nextBatchSize('zh', entries, {}, NOW)).toBe(2);
    expect(startBatch('zh', { entries, stats: {}, now: new Date(NOW) }).keys).toEqual([fk(24), fk(25)]);
    for (let i = 24; i <= 25; i++) seed(fk(i), { due: NOW + 3 * DAY, last: NOW - DAY });
    expect(nextBatchSize('zh', entries, {}, NOW)).toBe(0);
    expect(startBatch('zh', { entries, stats: {}, now: new Date(NOW) })).toBeNull();
  });

  it('warns when the words newly learned today in that language go over 20, never blocks, does not count batches (D49)', () => {
    const study = (lang, size, n = size) => {
      const batch = startBatch(lang, { entries, stats: {}, now: new Date(NOW), size });
      batch.keys.slice(0, n).forEach((key) => grade(key, 4, { now: new Date(NOW) }));
      return batch;
    };
    for (let i = 0; i < 5; i++) study('zh', 4); // 5 batches, 20 words
    expect(ffBatchesToday(new Date(NOW))).toBe(5);
    expect(batchWarning('zh', new Date(NOW)), '20 words').toBe(false);
    study('zh', 4, 0); // started but nothing graded yet: not learned
    expect(batchWarning('zh', new Date(NOW))).toBe(false);
    study('zh', 4, 1);
    expect(batchWarning('zh', new Date(NOW)), '21 words').toBe(true);
    expect(batchWarning('vi', new Date(NOW)), 'the other language').toBe(false);
    expect(startBatch('zh', { entries, stats: {}, now: new Date(NOW) }), 'never blocks').not.toBeNull();
    expect(getDay(NOW + DAY).ff).toEqual({ batches: 0, items: [], new: [] });
  });

  it('words started on an earlier day are not newly learned today (D49)', () => {
    for (let i = 1; i <= 15; i++) seed(fk(i), { due: NOW - DAY, last: NOW - DAY - 10 * MIN, state: 1, reps: 1, ivl: 1 });
    for (const size of [10, 10, 5]) for (const key of startBatch('zh', { entries, stats: {}, now: new Date(NOW), size }).keys) grade(key, 4, { now: new Date(NOW) });
    expect(ffLearnedToday('zh', new Date(NOW))).toBe(25);
    expect(batchWarning('zh', new Date(NOW)), '10 new words').toBe(false);
  });

  it('batch status: unseen cards, a due step, graduation after a 1 day interval, done with waiting cards', () => {
    const { keys: batch } = startBatch('zh', { entries, stats: {}, now: new Date(NOW), size: 3 });
    expect(batchStatus(batch, NOW)).toMatchObject({ total: 3, graduated: 0, next: batch[0], done: false });
    grade(batch[0], 4, { now: new Date(NOW) }); // Easy: Review, 3–5 days
    expect(batchStatus(batch, NOW)).toMatchObject({ graduated: 1, next: batch[1] });
    grade(batch[1], 3, { now: new Date(NOW) }); // Good: first learning step 10 min
    expect(batchStatus(batch, NOW)).toMatchObject({ graduated: 1, next: batch[2] });
    grade(batch[2], 3, { now: new Date(NOW) });
    const waiting = batchStatus(batch, NOW);
    expect(waiting).toMatchObject({ graduated: 1, next: null, waiting: 2, done: true });
    expect(batchStatus(batch, NOW + 13 * MIN).next).toBe(batch[1]);
    grade(batch[1], 3, { now: new Date(NOW + 13 * MIN) }); // second step passed: graduates (due 1 day or more)
    expect(batchStatus(batch, NOW + 13 * MIN)).toMatchObject({ graduated: 2, next: batch[2] });
  });

  it('never shows a waiting card early: the batch is done, and the waiting cards come first in the next batch after they are due (D48, D49)', () => {
    const { keys: batch } = startBatch('zh', { entries, stats: {}, now: new Date(NOW) });
    batch.forEach((key, i) => grade(key, i < 2 ? 3 : 4, { now: new Date(NOW) })); // two Good (10 min step), eight Easy
    expect(batchStatus(batch, NOW + 9 * MIN)).toMatchObject({ graduated: 8, next: null, waiting: 2, done: true });
    const next = startBatch('zh', { entries, stats: {}, now: new Date(NOW + MIN) });
    expect(next.keys).toEqual(Array.from({ length: 10 }, (_, i) => fk(i + 11))); // not due yet: new words meanwhile
    const later = startBatch('zh', { entries, stats: {}, now: new Date(NOW + 13 * MIN) });
    expect(later.keys.slice(0, 2).sort()).toEqual([batch[0], batch[1]]);
    expect(batchStatus(later.keys, NOW + 13 * MIN).next).toBe(later.keys[0]); // due: before the unseen words
  });

  it('a card started today stays out of the Cards tab until tomorrow, then it is reviewed there', () => {
    const { keys: batch } = startBatch('zh', { entries, stats: {}, now: new Date(NOW), size: 1 });
    grade(batch[0], 4, { now: new Date(NOW) });
    expect(todayQueue('zh', { now: NOW + 3600000 }).some((item) => item.key === batch[0])).toBe(false);
    const tomorrow = at(2026, 12, 10, 9, 0);
    expect(todayQueue('zh', { now: tomorrow }).some((item) => item.key === batch[0] && item.type === 'f')).toBe(true);
  });
});
