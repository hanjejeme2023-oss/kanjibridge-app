import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyCard, fsrs, generatorParameters, Rating, State } from 'ts-fsrs';
import { installStorage } from './fake-storage.js';
import {
  appendLog, cardKey, cardsOf, chunkKey, fromArray, getCard, getUi, guard, GUARD_LIMIT, isCardArray, kbSize,
  keyIndex, lastStudied, logMonths, monthOf, parseKey, putCard, readChunk, readLog, resetStoreCache,
  revkeyList, setWordFilter, toArray,
} from '../../../src/app/srs/store.js';

let storage;
beforeEach(() => {
  storage = installStorage();
  setWordFilter(null);
  resetStoreCache();
});

const T0 = Date.UTC(2026, 11, 1, 12, 0, 0);
const scheduler = fsrs(generatorParameters({ enable_fuzz: true, learning_steps: ['1m', '10m'], relearning_steps: ['10m'] }));

describe('card keys', () => {
  it('builds and parses word × language × type keys', () => {
    expect(cardKey('w00132', 'vi', 'r')).toBe('w00132:vi:r');
    expect(parseKey('w00132:vi:r')).toEqual({ wordId: 'w00132', lang: 'vi', type: 'r' });
    expect(parseKey('w00132:ko:r')).toBeNull();
    expect(parseKey('w00132:vi:x')).toBeNull();
    expect(parseKey('w00132:vi')).toBeNull();
    expect(parseKey(null)).toBeNull();
  });
});

describe('CardArray', () => {
  it('round-trips a ts-fsrs Card in every state', () => {
    let card = createEmptyCard(new Date(T0));
    const seen = new Set();
    const grades = [Rating.Good, Rating.Good, Rating.Good, Rating.Again, Rating.Hard, Rating.Good, Rating.Easy];
    let now = T0;
    for (const g of grades) {
      card = scheduler.next(card, new Date(now), g).card;
      seen.add(card.state);
      const arr = toArray(card);
      expect(isCardArray(arr)).toBe(true);
      expect(toArray(fromArray(arr))).toEqual(arr);
      const back = fromArray(arr);
      expect(back.state).toBe(card.state);
      expect(back.reps).toBe(card.reps);
      expect(back.lapses).toBe(card.lapses);
      expect(back.learning_steps).toBe(card.learning_steps);
      expect(Math.abs(back.due.getTime() - card.due.getTime())).toBeLessThanOrEqual(30000);
      expect(Math.abs(back.stability - card.stability)).toBeLessThanOrEqual(0.00005);
      now = card.due.getTime();
    }
    expect([...seen].sort()).toEqual([State.Learning, State.Review, State.Relearning].sort());
  });

  it('keeps the optional born flag', () => {
    const card = scheduler.next(createEmptyCard(new Date(T0)), new Date(T0), Rating.Easy).card;
    const arr = toArray(card, true);
    expect(arr).toHaveLength(9);
    expect(arr[8]).toBe(1);
    expect(isCardArray(arr)).toBe(true);
    expect(toArray(fromArray(arr), arr[8] === 1)).toEqual(arr);
  });

  it('schedules a restored card like the original when times are whole minutes', () => {
    const card = scheduler.next(createEmptyCard(new Date(T0)), new Date(T0), Rating.Easy).card;
    const restored = fromArray(toArray(card));
    const later = new Date(card.due.getTime() + 86400000);
    for (const g of [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy]) {
      const a = scheduler.next(card, later, g).card, b = scheduler.next(restored, later, g).card;
      expect(b.due.getTime()).toBe(a.due.getTime());
      expect(b.state).toBe(a.state);
      expect(b.stability).toBeCloseTo(a.stability, 3);
    }
  });

  it('rejects malformed arrays', () => {
    const good = [29000000, 2.3065, 2.1181, 2, 1, 0, 0, 28990000];
    expect(isCardArray(good)).toBe(true);
    expect(isCardArray(good.slice(0, 7))).toBe(false);
    expect(isCardArray([...good, 0])).toBe(false);
    expect(isCardArray([...good, 1, 1])).toBe(false);
    expect(isCardArray(good.map((v, i) => (i === 1 ? 'x' : v)))).toBe(false);
    expect(isCardArray(good.map((v, i) => (i === 3 ? 4 : v)))).toBe(false);
    expect(isCardArray(good.map((v, i) => (i === 4 ? 1.5 : v)))).toBe(false);
    expect(isCardArray(good.map((v, i) => (i === 1 ? NaN : v)))).toBe(false);
    expect(isCardArray(null)).toBe(false);
  });
});

describe('card records in storage', () => {
  const arr = [29000000, 2.3065, 2.1181, 2, 1, 0, 0, 28990000];

  it('skips malformed entries and unknown words when reading', () => {
    storage.setItem('kb_fsrs_vi', JSON.stringify({
      'w1:r': arr, 'w2:r': [1, 2], 'w3:x': arr, 'w4:l': 'bad', 'w5:r': null, 'gone:r': arr, nocolon: arr,
    }));
    setWordFilter((id) => id !== 'gone');
    expect(Object.keys(cardsOf('vi'))).toEqual(['w1:r']);
    expect(getCard('w1:vi:r')).toEqual(arr);
    expect(getCard('w1:zh:r')).toBeNull();
  });

  it('treats null, corrupt JSON and non-objects as absent without throwing', () => {
    for (const raw of ['null', '{bad', '[1,2]', '5', '"text"']) {
      storage.setItem('kb_fsrs_zh', raw);
      resetStoreCache();
      expect(cardsOf('zh')).toEqual({});
    }
  });

  it('writes one language object per card write', () => {
    expect(putCard('w1:zh:r', arr)).toBe(true);
    expect(putCard('w1:zh:l', [...arr.slice(0, 3), 0, 0, 0, 0, 0])).toBe(true);
    expect(storage.json('kb_fsrs_zh')).toEqual({ 'w1:r': arr, 'w1:l': [29000000, 2.3065, 2.1181, 0, 0, 0, 0, 0] });
    expect(storage.json('kb_fsrs_vi')).toBeUndefined();
    expect(() => putCard('w1:ko:r', arr)).toThrow();
  });
});

describe('review log', () => {
  it('appends entries to the chunk of the UTC month with millisecond IDs', () => {
    const at = Date.UTC(2026, 11, 3, 5, 6, 7);
    expect(appendLog('w1:vi:r', 3, at, 4.4)).toBe(true);
    expect(storage.json('kb_revlog_2026-12')).toEqual([[at, 0, 3, 4400, 0, 0, 0, 0]]);
    expect(storage.json('kb_revkeys')).toEqual(['w1:vi:r']);
  });

  it('starts a new chunk exactly at the UTC month boundary', () => {
    const last = Date.UTC(2026, 11, 31, 23, 59, 59);
    const first = Date.UTC(2027, 0, 1, 0, 0, 0);
    appendLog('w1:vi:r', 1, last, 3);
    appendLog('w1:vi:r', 3, first, 3);
    expect(storage.json('kb_revlog_2026-12')).toEqual([[last, 0, 1, 3000, 0, 0, 0, 0]]);
    expect(storage.json('kb_revlog_2027-01')).toEqual([[first, 0, 3, 3000, 0, 0, 0, 0]]);
    expect(monthOf(last)).toBe('2026-12');
    expect(monthOf(first)).toBe('2027-01');
    expect(logMonths()).toEqual(['2026-12', '2027-01']);
  });

  it('uses UTC, not the local date, for the month', () => {
    // 2027-01-01 08:00 in Tokyo is still December in UTC.
    expect(monthOf(Date.UTC(2026, 11, 31, 23, 0, 0))).toBe('2026-12');
  });

  it('keeps kb_revkeys indices stable across reloads', () => {
    expect(keyIndex('a:vi:r')).toBe(0);
    expect(keyIndex('b:zh:l')).toBe(1);
    expect(keyIndex('a:vi:r')).toBe(0);
    resetStoreCache();
    expect(keyIndex('c:vi:f')).toBe(2);
    expect(keyIndex('b:zh:l')).toBe(1);
    expect(revkeyList()).toEqual(['a:vi:r', 'b:zh:l', 'c:vi:f']);
  });

  it('caps the duration at 120 s and stores milliseconds', () => {
    appendLog('w1:vi:r', 2, T0, 500);
    appendLog('w1:vi:r', 4, T0 + 1000, -3);
    expect(readChunk('2026-12').map((e) => e[3])).toEqual([120000, 0]);
  });

  it('derives "last studied" from the newest entry with grade ≥ 1', () => {
    expect(lastStudied()).toBeNull();
    appendLog('w1:vi:r', 3, T0, 5);
    appendLog('w2:vi:r', 0, T0 + 60000, 0);
    expect(lastStudied()).toBe(T0);
    appendLog('w2:vi:r', 1, Date.UTC(2027, 0, 2), 5);
    expect(lastStudied()).toBe(Date.UTC(2027, 0, 2));
  });

  it('exports every chunk with the key index', () => {
    appendLog('w1:vi:r', 3, Date.UTC(2026, 10, 5), 5);
    appendLog('w2:zh:r', 4, Date.UTC(2026, 11, 5), 5);
    const log = readLog();
    expect(log.revkeys).toEqual(['w1:vi:r', 'w2:zh:r']);
    expect(Object.keys(log.months)).toEqual(['2026-11', '2026-12']);
  });
});

describe('storage guard (§3.7)', () => {
  const fill = (month, chars) => storage.setItem(chunkKey(month), JSON.stringify([[0, 0, 3, 5]]) + ' '.repeat(chars));

  it('does nothing at or below 4.0 M characters', () => {
    fill('2026-01', 1_000_000);
    expect(guard(T0)).toEqual([]);
    expect(storage.getItem('kb_revlog_2026-01')).not.toBeNull();
  });

  it('prunes the oldest months to below 3.5 M, keeping the current and previous months and all cards', () => {
    const arr = [29000000, 2.3065, 2.1181, 2, 1, 0, 0, 28990000];
    putCard('w1:vi:r', arr);
    keyIndex('w1:vi:r');
    for (const m of ['2026-08', '2026-09', '2026-10']) fill(m, 1_000_000);
    fill('2026-11', 900_000);
    fill('2026-12', 900_000);
    expect(kbSize()).toBeGreaterThan(GUARD_LIMIT);
    expect(guard(T0)).toEqual(['2026-08', '2026-09']);
    expect(kbSize()).toBeLessThan(3_500_000);
    expect(logMonths()).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(storage.json('kb_fsrs_vi')).toEqual({ 'w1:r': arr });
    expect(storage.json('kb_revkeys')).toEqual(['w1:vi:r']);
  });

  it('never deletes the current or previous month, even if still above the limit', () => {
    fill('2026-11', 2_500_000);
    fill('2026-12', 2_500_000);
    expect(guard(T0)).toEqual([]);
    expect(logMonths()).toEqual(['2026-11', '2026-12']);
  });

  it('runs after a log write', () => {
    for (const m of ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11']) fill(m, 900_000);
    appendLog('w1:vi:r', 3, T0, 5);
    expect(logMonths()).toEqual(['2026-09', '2026-10', '2026-11', '2026-12']);
  });

  it('drops a log write that still fails, keeps the card and counts it', () => {
    const arr = [29000000, 2.3065, 2.1181, 2, 1, 0, 0, 28990000];
    expect(putCard('w1:vi:r', arr)).toBe(true);
    storage.fail = (key) => key.startsWith('kb_revlog_');
    expect(appendLog('w1:vi:r', 3, T0, 5)).toBe(false);
    expect(storage.json('kb_fsrs_vi')).toEqual({ 'w1:r': arr });
    expect(getUi().logDropped).toBe(1);
    expect(storage.json('kb_srs_ui')).toEqual({ hardNote: 0, logDropped: 1 });
    storage.fail = null;
    expect(appendLog('w1:vi:r', 3, T0 + 1000, 5)).toBe(true);
    expect(readChunk('2026-12')).toHaveLength(1);
  });
});
