import { beforeEach, describe, expect, it } from 'vitest';
import { FakeStorage } from './fake-storage.js';
import { answersByDay, streakOf, studyStats, wordStats } from '../../../src/app/srs/stats.js';
import { appendLog, putCard, resetStoreCache } from '../../../src/app/srs/store.js';
import { configure } from '../../../src/app/srs/context.js';

const DAY = 86400000, NOW = new Date(2026, 11, 25, 12).getTime();
beforeEach(() => {
  globalThis.localStorage = new FakeStorage(); resetStoreCache();
  configure({ order: { vi: ['a', 'b', 'c'], zh: [] }, has: (id, lang) => lang === 'vi' && 'abc'.includes(id), custom: () => [] });
});

describe('profile numbers (D118)', () => {
  it('is all zero without records', () => {
    const stats = studyStats(NOW);
    expect(stats).toMatchObject({ today: 0, streak: 0 });
    expect(stats.recent).toHaveLength(7);
    expect(stats.recent.at(-1).day).toBe('2026-12-25');
    expect(wordStats('vi')).toEqual({ mastered: 0, started: 0, total: 3 });
  });
  it('counts graded answers per study day (04:00) and never imports', () => {
    appendLog('a:vi:r', 3, NOW); appendLog('a:vi:r', 1, NOW + 1000); appendLog('b:vi:r', 0, NOW);
    appendLog('a:vi:r', 3, new Date(2026, 11, 25, 2).getTime()); // before 04:00: still the day before
    const stats = studyStats(NOW);
    expect(stats.today).toBe(2);
    expect(stats.recent.map(d => d.n)).toEqual([0, 0, 0, 0, 0, 1, 2]);
    expect(stats.streak).toBe(2);
  });
  it('keeps the row until today is over, and a missed day breaks it', () => {
    appendLog('a:vi:r', 3, NOW - DAY); appendLog('a:vi:r', 3, NOW - 2 * DAY); appendLog('a:vi:r', 3, NOW - 4 * DAY);
    expect(studyStats(NOW).streak).toBe(2);
    expect(studyStats(NOW + DAY).streak).toBe(0);
    expect(streakOf(answersByDay(), -1)).toBe(0);
  });
  it('separates mastered, started and untouched words; other card types do not count', () => {
    const min = NOW / 60000;
    putCard('a:vi:r', [min, 30, 2500, 2, 5, 0, 0, min]);
    putCard('b:vi:r', [min, 3, 2500, 2, 2, 0, 0, min]);
    putCard('b:vi:l', [min, 30, 2500, 2, 2, 0, 0, min]);
    expect(wordStats('vi')).toEqual({ mastered: 1, started: 1, total: 3 });
  });
});
