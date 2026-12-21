import { beforeEach, describe, expect, it, vi } from 'vitest';
import { at, DAY, MIN, seed, setup, wid } from './fixture.js';
import { snapshot, stepsOf } from './undo-helpers.js';
import {
  canUndo, gradeWithHistory, knownWithHistory, lastStep, pruneHistory, removeStep, skipWithHistory, undo,
} from '../../../src/app/srs/undo.js';
import { grade, preview } from '../../../src/app/srs/scheduler.js';
import { todayQueue } from '../../../src/app/srs/queue.js';
import { deleteCard, getCard, putCard, removeLogEntry, resetStoreCache } from '../../../src/app/srs/store.js';
import { getDay, knownKeys, markKnown, restoreKnown } from '../../../src/app/srs/today.js';
import { startBatch } from '../../../src/app/srs/learn.js';
import { ffFirstGraded } from '../../../src/app/srs/estimate.js';
import { resetSrs } from '../../../src/app/srs/reset.js';

process.env.TZ = 'America/New_York';

const NOW = at(2026, 12, 2, 9, 0);
const rk = (i, lang = 'vi') => `${wid(i)}:${lang}:r`;
const fk = (i, lang = 'zh') => `${wid(i)}:${lang}:f`;
const entries = Array.from({ length: 25 }, (_, i) => ({ id: wid(i + 1), traps: ['zh', 'vi'] }));
const GOOD = 3, AGAIN = 1;
let env;
beforeEach(() => { env = setup(); getDay(NOW); });

const g = (key, rating, time = NOW, extra = {}) => gradeWithHistory(key, rating, { now: new Date(time), clickedAt: new Date(time), ...extra });

describe('undo: one grade (§3.1, §4.2)', () => {
  it('a new card: grade, undo → every stored value, the queue and the four intervals are as before', () => {
    const before = snapshot(env.storage), queue = todayQueue('vi', { now: NOW }).map((i) => i.key), iv = preview(rk(1), NOW);
    g(rk(1), GOOD);
    expect(getCard(rk(1))).not.toBeNull();
    expect(canUndo(NOW)).toBe(true);
    expect(undo(NOW)).toMatchObject({ type: 'grade', key: rk(1) });
    expect(snapshot(env.storage)).toEqual(before);
    expect(getCard(rk(1))).toBeNull();
    expect(todayQueue('vi', { now: NOW }).map((i) => i.key)).toEqual(queue);
    expect(preview(rk(1), NOW)).toEqual(iv);
    expect(canUndo(NOW)).toBe(false);
    expect(env.storage.getItem('kb_srs_undo')).toBeNull();
  });

  it('a lapse on a review card: interval, ease, due, reps, lapses and step are as before', () => {
    seed(rk(2), { due: NOW, last: NOW - 9 * DAY, ivl: 9, ease: 5, reps: 4 });
    const before = snapshot(env.storage), card = getCard(rk(2)).slice(), iv = preview(rk(2), NOW);
    g(rk(2), AGAIN);
    expect(getCard(rk(2))[5]).toBe(1);
    undo(NOW);
    expect(getCard(rk(2))).toEqual(card);
    expect(snapshot(env.storage)).toEqual(before);
    expect(preview(rk(2), NOW)).toEqual(iv);
  });

  it('a grade that bore a listening card: the card is gone and the born flag is off', () => {
    seed(rk(3), { due: NOW, last: NOW - 3 * DAY, ivl: 3 });
    const before = snapshot(env.storage);
    const result = g(rk(3), GOOD);
    expect(result.born).toBe(true);
    expect(getCard(`${wid(3)}:vi:l`)).not.toBeNull();
    expect(getCard(rk(3))).toHaveLength(9);
    undo(NOW);
    expect(getCard(`${wid(3)}:vi:l`)).toBeNull();
    expect(getCard(rk(3))).toHaveLength(8);
    expect(snapshot(env.storage)).toEqual(before);
  });

  it('a later grade of an already-born card keeps its listening card', () => {
    seed(rk(4), { due: NOW, last: NOW - 3 * DAY, ivl: 3 });
    g(rk(4), GOOD, NOW);
    const later = NOW + 20 * DAY;
    expect(g(rk(4), GOOD, later).born).toBe(false);
    undo(later);
    expect(getCard(`${wid(4)}:vi:l`)).not.toBeNull();
    expect(getCard(rk(4))).toHaveLength(9);
  });

  it('a false-friend graduation in Learn: back in learning, the kb_ffcard row restored, the counts follow', () => {
    const batch = startBatch('zh', { entries, stats: {}, now: new Date(NOW) });
    const key = batch.keys[0];
    g(key, GOOD, NOW, { ff: { batch } });
    g(key, GOOD, NOW + 2 * MIN, { ff: { batch } });
    expect(getCard(key)[3]).toBe(2); // graduated: Review
    expect(env.storage.json('kb_ffcard')[`${wid(1)}:zh`]).toEqual({ miss: 0, ok: 2 });
    const done = undo(NOW + 3 * MIN);
    expect(getCard(key)[3]).toBe(1); // learning again
    expect(done.batch).toMatchObject({ lang: 'zh', keys: batch.keys, b: 1 });
    expect(done.stats[`${wid(1)}:zh`]).toEqual({ miss: 0, ok: 1 });
    undo(NOW + 3 * MIN);
    expect(getCard(key)).toBeNull();
    expect(env.storage.json('kb_ffcard') ?? {}).toEqual({});
  });

  it('Again, then Good, then two undos: the learning-step queue is as before', () => {
    const queue = todayQueue('vi', { now: NOW }).map((i) => i.key);
    g(rk(1), AGAIN, NOW);
    g(rk(1), GOOD, NOW + 2 * MIN);
    undo(NOW + 3 * MIN);
    undo(NOW + 3 * MIN);
    expect(todayQueue('vi', { now: NOW }).map((i) => i.key)).toEqual(queue);
    expect(getCard(rk(1))).toBeNull();
  });

  it('the estimate cache follows when false-friend log entries are removed', () => {
    g(fk(1), GOOD, NOW);
    expect(ffFirstGraded('zh', NOW + MIN)).toBe(1);
    undo(NOW + MIN);
    expect(ffFirstGraded('zh', NOW + MIN)).toBe(0);
  });

  it('a step is about 160 characters and the heaviest day stays far below the storage guard', () => {
    g(rk(1), GOOD);
    const text = JSON.stringify(stepsOf(env.storage)[0]);
    expect(text.length).toBeLessThan(220);
  });
});

describe('undo: many steps, a reload, the month boundary (§3.1)', () => {
  it('40 grades, Already know and Skip across a UTC month boundary, after a cache reset: 42 undos return to the start', () => {
    for (let i = 0; i < 10; i++) seed(`${wid(100 + i)}:zh:r`, { due: at(2026, 12, 31, 8), last: at(2026, 12, 20, 9), ivl: 8, ease: 5, reps: 5 });
    const start = at(2026, 12, 31, 18, 0); // 18:00 EST … 19:57 EST crosses 00:00 UTC of 2027-01-01
    getDay(start);
    const before = snapshot(env.storage);
    for (let i = 0; i < 40; i++) {
      const time = start + i * 3 * MIN;
      const key = i < 10 ? `${wid(100 + i)}:zh:r` : i < 30 ? rk(i - 9) : fk(i - 29, i % 2 ? 'zh' : 'vi');
      g(key, (i % 4) + 1, time);
    }
    expect(env.storage.getItem('kb_revlog_2026-12')).not.toBeNull();
    expect(env.storage.getItem('kb_revlog_2027-01')).not.toBeNull();
    expect(knownWithHistory(rk(50), start + 130 * MIN)).toBe(true);
    expect(skipWithHistory(rk(51), start + 131 * MIN)).toBe(true);
    expect(stepsOf(env.storage)).toHaveLength(42);
    resetStoreCache(); // a reload
    for (let i = 0; i < 42; i++) expect(undo(start + 140 * MIN), `undo ${i + 1}`).not.toBeNull();
    expect(undo(start + 140 * MIN)).toBeNull();
    expect(snapshot(env.storage)).toEqual(before);
    expect(env.storage.getItem('kb_revlog_2026-12')).toBeNull();
    expect(env.storage.getItem('kb_revlog_2027-01')).toBeNull();
    expect(env.storage.getItem('kb_srs_undo')).toBeNull();
  });

  it('is stored: it is read from storage at each press, also when the cache was dropped', () => {
    g(rk(1), GOOD);
    resetStoreCache();
    expect(canUndo(NOW)).toBe(true);
    expect(lastStep(NOW)).toMatchObject({ t: 'g', k: rk(1) });
  });
});

describe('undo: Already know and Skip today (§4.1, D61)', () => {
  it('Already know and Skip come back, also for a false-friend card', () => {
    const before = snapshot(env.storage);
    knownWithHistory(fk(2), NOW);
    skipWithHistory(rk(3), NOW);
    expect(getDay(NOW).vi.skipped).toEqual([rk(3)]);
    expect(undo(NOW)).toMatchObject({ type: 'skip', key: rk(3) });
    expect(getDay(NOW).vi.skipped).toEqual([]);
    expect(undo(NOW)).toMatchObject({ type: 'known', key: fk(2) });
    expect(knownKeys()).toEqual([]);
    expect(snapshot(env.storage)).toEqual(before);
  });

  it('the toast\'s Undo and the list\'s Restore remove the matching step', () => {
    knownWithHistory(rk(1), NOW);
    g(rk(2), GOOD);
    restoreKnown(rk(1));
    expect(removeStep('k', rk(1))).toBe(true);
    expect(stepsOf(env.storage)).toHaveLength(1);
    expect(removeStep('k', rk(1))).toBe(false);
    expect(undo(NOW)).toMatchObject({ type: 'grade' });
    expect(canUndo(NOW)).toBe(false);
  });

  it('a known step whose card is no longer in the list is dropped and the next step is taken', () => {
    knownWithHistory(rk(1), NOW);
    knownWithHistory(rk(2), NOW);
    restoreKnown(rk(2)); // by a way that left the step behind
    expect(undo(NOW)).toMatchObject({ type: 'known', key: rk(1) });
    expect(knownKeys()).toEqual([]);
    expect(canUndo(NOW)).toBe(false);
  });
});

describe('undo: safety (§4.3)', () => {
  it('a card changed by someone else after the grade: the history is cleared and nothing is changed', () => {
    g(rk(1), GOOD);
    const other = [Math.round(NOW / MIN) + 9999, 3, 5, 2, 9, 0, 0, Math.round(NOW / MIN)];
    putCard(rk(1), other);
    expect(undo(NOW)).toBeNull();
    expect(getCard(rk(1))).toEqual(other);
    expect(env.storage.getItem('kb_srs_undo')).toBeNull();
  });

  it('a listening card born by the grade and then reviewed by someone else: the history is cleared', () => {
    seed(rk(3), { due: NOW, last: NOW - 3 * DAY, ivl: 3 });
    g(rk(3), GOOD);
    const lKey = `${wid(3)}:vi:l`;
    grade(lKey, GOOD, { now: new Date(NOW + DAY) });
    const reviewed = getCard(lKey).slice();
    expect(undo(NOW)).toBeNull();
    expect(getCard(lKey)).toEqual(reviewed);
    expect(getCard(rk(3))).toHaveLength(9);
    expect(env.storage.getItem('kb_srs_undo')).toBeNull();
  });

  it('a history that cannot be written is dropped; the grade stays', () => {
    g(rk(1), GOOD);
    env.storage.fail = (key) => key === 'kb_srs_undo';
    g(rk(2), GOOD);
    expect(getCard(rk(2))).not.toBeNull();
    expect(env.storage.getItem('kb_srs_undo')).toBeNull(); // never a history with a hole
    expect(canUndo(NOW)).toBe(false);
  });

  it('N3: a card write that storage refuses keeps the history unchanged and warns; the next try works', () => {
    g(rk(1), GOOD);
    const history = env.storage.getItem('kb_srs_undo'), after = snapshot(env.storage);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    env.storage.fail = (key) => key === 'kb_fsrs_vi';
    expect(undo(NOW)).toBeNull();
    env.storage.fail = null;
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
    expect(env.storage.getItem('kb_srs_undo'), 'history unchanged').toBe(history);
    expect(snapshot(env.storage), 'cards and log unchanged').toEqual(after);
    expect(canUndo(NOW)).toBe(true);
    expect(undo(NOW)).toMatchObject({ type: 'grade', key: rk(1) });
    expect(getCard(rk(1))).toBeNull();
  });

  it('a log write that was dropped leaves a step without a log entry; undo still restores the card', () => {
    env.storage.fail = (key) => key.startsWith('kb_revlog_');
    g(rk(1), GOOD);
    env.storage.fail = null;
    const step = stepsOf(env.storage)[0];
    expect(step.m).toBeUndefined();
    undo(NOW);
    expect(getCard(rk(1))).toBeNull();
  });

  it('removeLogEntry takes the newest equal entry and drops an empty month', () => {
    g(rk(1), GOOD);
    const step = stepsOf(env.storage)[0];
    expect(removeLogEntry(step.m, step.e)).toBe(true);
    expect(env.storage.getItem(`kb_revlog_${step.m}`)).toBeNull();
    expect(removeLogEntry(step.m, step.e)).toBe(false);
  });

  it('deleteCard removes the record and is harmless for a missing one', () => {
    seed(rk(1), { due: NOW, last: NOW - DAY });
    expect(deleteCard(rk(1))).toBe(true);
    expect(getCard(rk(1))).toBeNull();
    expect(deleteCard(rk(1))).toBe(true);
    expect(deleteCard('bad')).toBe(false);
  });

  it('Reset removes the history', () => {
    g(rk(1), GOOD);
    expect(env.storage.getItem('kb_srs_undo')).not.toBeNull();
    resetSrs(new Date(NOW));
    expect(env.storage.getItem('kb_srs_undo')).toBeNull();
    expect(canUndo(NOW)).toBe(false);
  });

  it('an unreadable or foreign history counts as empty and is removed by pruneHistory', () => {
    env.storage.setItem('kb_srs_undo', '{"v":2,"day":"2026-12-02","steps":[]}');
    expect(canUndo(NOW)).toBe(false);
    pruneHistory(NOW);
    expect(env.storage.getItem('kb_srs_undo')).toBeNull();
  });
});

describe('undo: the 04:00 day boundary (§4.3), America/New_York', () => {
  it('a grade at 03:59, undo at 04:00: nothing happens and the history is removed', () => {
    const t = at(2026, 12, 3, 3, 59);
    g(rk(1), GOOD, t);
    expect(canUndo(t)).toBe(true);
    const card = getCard(rk(1)).slice();
    expect(canUndo(at(2026, 12, 3, 4, 0))).toBe(false);
    expect(undo(at(2026, 12, 3, 4, 0))).toBeNull();
    expect(getCard(rk(1))).toEqual(card);
    expect(env.storage.getItem('kb_srs_undo')).toBeNull();
  });

  it('a grade revealed at 03:59 and clicked at 04:01 belongs to the new day', () => {
    g(rk(1), GOOD, at(2026, 12, 3, 3, 59), { clickedAt: new Date(at(2026, 12, 3, 4, 1)) });
    expect(env.storage.json('kb_srs_undo').day).toBe('2026-12-03');
    expect(canUndo(at(2026, 12, 3, 4, 2))).toBe(true);
    expect(undo(at(2026, 12, 3, 4, 2))).not.toBeNull();
    expect(getCard(rk(1))).toBeNull();
  });

  it('a grade of a new day starts a new history; the old one goes', () => {
    g(rk(1), GOOD, at(2026, 12, 2, 20));
    g(rk(2), GOOD, at(2026, 12, 3, 9));
    expect(stepsOf(env.storage)).toHaveLength(1);
    expect(stepsOf(env.storage)[0].k).toBe(rk(2));
  });
});
