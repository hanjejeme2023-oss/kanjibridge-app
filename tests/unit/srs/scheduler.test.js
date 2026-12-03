import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyCard, fsrs, generatorParameters, Rating, State } from 'ts-fsrs';
import { installStorage } from './fake-storage.js';
import { fromArray, getCard, putCard, readChunk, resetStoreCache, setWordFilter, toArray } from '../../../src/app/srs/store.js';
import { setRetention } from '../../../src/app/srs/config.js';
import {
  grade, memory, parameters, preview, retrievability, scheduler, stability,
} from '../../../src/app/srs/scheduler.js';

let storage;
beforeEach(() => {
  storage = installStorage();
  setWordFilter(null);
  resetStoreCache();
});

const T0 = Date.UTC(2026, 11, 1, 12, 0, 0);
const DAY = 86400000;
const ref = () => fsrs(generatorParameters({
  request_retention: 0.9, maximum_interval: 36500, enable_fuzz: true, enable_short_term: true,
  learning_steps: ['1m', '10m'], relearning_steps: ['10m'],
}));

// Brings a stored card to `state`, returning the time of the next grade.
function prepare(key, state) {
  let now = T0;
  if (state === State.New) return now;
  grade(key, Rating.Good, { now: new Date(now) }); // Learning, step 1
  if (state === State.Learning) return now + 60000;
  now += 10 * 60000;
  grade(key, Rating.Good, { now: new Date(now) }); // Review
  now += 3 * DAY;
  if (state === State.Review) return now;
  grade(key, Rating.Again, { now: new Date(now) }); // Relearning
  return now + 10 * 60000;
}

describe('configuration (§4.1)', () => {
  it('uses the FSRS-6 defaults with fuzz, short-term steps 1m/10m and relearning 10m', () => {
    const p = parameters();
    expect(p.w).toHaveLength(21);
    expect(p.request_retention).toBe(0.9);
    expect(p.maximum_interval).toBe(36500);
    expect(p.enable_fuzz).toBe(true);
    expect(p.enable_short_term).toBe(true);
    expect(p.learning_steps).toEqual(['1m', '10m']);
    expect(p.relearning_steps).toEqual(['10m']);
  });

  it('makes a new scheduler when the retention changes', () => {
    const first = scheduler();
    expect(scheduler()).toBe(first);
    setRetention(0.85);
    const second = scheduler();
    expect(second).not.toBe(first);
    expect(second.parameters.request_retention).toBe(0.85);
  });
});

describe('grading (§4.2)', () => {
  for (const state of [State.New, State.Learning, State.Review, State.Relearning]) {
    for (const rating of [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy]) {
      it(`grade ${rating} on a ${State[state]} card gives the ts-fsrs result`, () => {
        const key = 'w1:vi:r';
        const now = new Date(prepare(key, state));
        const stored = getCard(key);
        const before = stored ? fromArray(stored) : createEmptyCard(now);
        if (stored) expect(stored[3]).toBe(state);
        const expected = ref().next(before, now, rating).card;
        const { card, intervalMs } = grade(key, rating, { now, duration: 7 });
        expect(card.due.getTime()).toBe(expected.due.getTime());
        expect(card.state).toBe(expected.state);
        expect(card.stability).toBe(expected.stability);
        expect(intervalMs).toBe(expected.due.getTime() - now.getTime());
        expect(getCard(key).slice(0, 8)).toEqual(toArray(expected));
      });
    }
  }

  it('gives the known intervals for a new card (1m, 6m, 10m, 8d)', () => {
    const now = new Date(T0);
    const p = preview('w1:vi:r', now);
    expect(p.slice(0, 3)).toEqual([60000, 6 * 60000, 10 * 60000]);
    // Easy is 8 d without fuzz (§2.1); fuzz spreads it around that value.
    const plain = fsrs(generatorParameters({ enable_fuzz: false, learning_steps: ['1m', '10m'] }));
    expect(Math.round((plain.next(createEmptyCard(now), now, Rating.Easy).card.due - now) / DAY)).toBe(8);
    expect(p[3]).toBe(ref().next(createEmptyCard(now), now, Rating.Easy).card.due - now);
    expect(p[3] / DAY).toBeGreaterThanOrEqual(7);
    expect(p[3] / DAY).toBeLessThanOrEqual(11);
  });

  it('preview equals grade for the same time, with fuzz on, on mature cards', () => {
    for (let i = 0; i < 4; i++) {
      for (const rating of [Rating.Hard, Rating.Good, Rating.Easy]) {
        storage = installStorage();
        resetStoreCache();
        const key = `w${i}:zh:r`;
        let now = T0 + i * 3600000;
        grade(key, Rating.Easy, { now: new Date(now) });
        for (let k = 0; k < 3; k++) { now = getCard(key)[0] * 60000 + i * 7 * 3600000; grade(key, Rating.Good, { now: new Date(now) }); }
        now = getCard(key)[0] * 60000 + DAY;
        const labels = preview(key, new Date(now));
        const { intervalMs } = grade(key, rating, { now: new Date(now) });
        expect(intervalMs).toBe(labels[rating - 1]);
      }
    }
  });

  it('writes the card first and one log entry per grade', () => {
    grade('w1:vi:r', Rating.Good, { now: new Date(T0), duration: 9 });
    grade('w1:vi:r', Rating.Hard, { now: new Date(T0 + 60000), duration: 200 });
    expect(readChunk('2026-12')).toEqual([[43200, 0, 3, 9], [43260, 0, 2, 120]]);
  });

  it('rejects other ratings and keys', () => {
    expect(() => grade('w1:vi:r', 0, { now: new Date(T0) })).toThrow();
    expect(() => grade('w1:vi:r', 5, { now: new Date(T0) })).toThrow();
    expect(() => grade('w1:ko:r', 3, { now: new Date(T0) })).toThrow();
  });
});

describe('R and S', () => {
  it('returns null for a card never reviewed', () => {
    expect(retrievability('w1:vi:r', new Date(T0))).toBeNull();
    expect(stability('w1:vi:r')).toBeNull();
    putCard('w1:vi:l', toArray(createEmptyCard(new Date(T0))));
    expect(retrievability('w1:vi:l', new Date(T0))).toBeNull();
    expect(stability('w1:vi:l')).toBeNull();
    expect(memory('w1:vi:r', new Date(T0)).state).toBe(State.New);
  });

  it('R is 0.90 when now − last review = S days', () => {
    // ts-fsrs counts whole elapsed days, so the check uses a whole-number S.
    const lastMin = Math.round(T0 / 60000);
    putCard('w1:vi:r', [lastMin + 10 * 1440, 10, 5, State.Review, 3, 0, 0, lastMin]);
    expect(retrievability('w1:vi:r', new Date(T0 + 10 * DAY))).toBeCloseTo(0.9, 6);
    expect(retrievability('w1:vi:r', new Date(T0 + 20 * DAY))).toBeLessThan(0.9);
    expect(stability('w1:vi:r')).toBe(10);
    const m = memory('w1:vi:r', new Date(T0));
    expect(m).toMatchObject({ S: 10, D: 5, state: State.Review, reps: 3, lapses: 0, lastReview: T0, due: T0 + 10 * DAY });
    expect(m.R).toBeCloseTo(1, 6);
  });
});
