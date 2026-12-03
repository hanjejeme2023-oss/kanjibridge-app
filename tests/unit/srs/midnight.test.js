// G3-F5: no grade is lost around 00:00 UTC, also at the end of a month or year (docs/STAGE3_SPEC.md §3.3, §3.4).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setup, wid } from './fixture.js';
import { grade, preview, retrievability } from '../../../src/app/srs/scheduler.js';
import { getCard, readChunk, readLog, resetStoreCache } from '../../../src/app/srs/store.js';

process.env.TZ = 'Asia/Tokyo';

const key = `${wid(1)}:vi:r`;
let env;
beforeEach(() => { env = setup(); vi.useFakeTimers({ toFake: ['Date'] }); });
afterEach(() => { vi.useRealTimers(); });

const gradeNow = (rating) => grade(key, rating, { now: new Date(), duration: 1 });
const reload = () => resetStoreCache();

describe('grades around 00:00 UTC (09:00 in Japan)', () => {
  it('the case of the gate: 23:59:40 and 5 s later', () => {
    vi.setSystemTime(new Date('2026-12-02T23:59:40Z'));
    gradeNow(1);
    reload();
    vi.setSystemTime(new Date('2026-12-02T23:59:45Z'));
    expect(preview(key, new Date())).toHaveLength(4);
    expect(() => gradeNow(3)).not.toThrow();
    expect(getCard(key)[4], 'both grades are in the record').toBe(2);
  });

  it('the stored last review is never later than the review', () => {
    for (const s of [0, 1, 29, 30, 31, 59]) {
      const at = Date.parse('2026-12-02T23:59:00Z') + s * 1000;
      env = setup();
      vi.setSystemTime(at);
      gradeNow(1);
      expect(getCard(key)[7] * 60000, `second ${s}`).toBeLessThanOrEqual(at);
      expect(at - getCard(key)[7] * 60000).toBeLessThan(60000);
    }
  });

  for (const [name, edge, months] of [
    ['a day', '2026-12-03T00:00:00Z', ['2026-12', '2026-12']],
    ['a month', '2026-12-01T00:00:00Z', ['2026-11', '2026-12']],
    ['a year', '2027-01-01T00:00:00Z', ['2026-12', '2027-01']],
  ]) it(`the end of ${name}: every pair of grades from 35 s before to 35 s after is saved and logged`, () => {
    const t0 = Date.parse(edge);
    for (const first of [1, 2, 3, 4]) for (let a = -35; a <= 35; a += 5) for (const gap of [0, 1, 5, 30, 61]) {
      env = setup();
      vi.setSystemTime(t0 + a * 1000);
      gradeNow(first);
      reload();
      vi.setSystemTime(t0 + (a + gap) * 1000);
      gradeNow(3);
      expect(getCard(key)[4]).toBe(2);
      expect(retrievability(key, new Date())).toBeGreaterThan(0.9);
      const entries = Object.values(readLog().months).flat();
      expect(entries.map((e) => e[2]), 'both grades are in the log').toEqual([first, 3]);
      const month = (s) => months[s < 0 ? 0 : 1];
      expect(readChunk(month(a)).some((e) => e[2] === first), 'in the chunk of its UTC month').toBe(true);
      expect(readChunk(month(a + gap)).at(-1)[0]).toBe(Math.floor((t0 + (a + gap) * 1000 - Date.parse(`${month(a + gap)}-01T00:00:00Z`)) / 1000));
    }
  });

  it('a grade shown before the edge and clicked after it goes to the chunk of the time it was shown (§4.2)', () => {
    vi.setSystemTime(new Date('2026-12-01T00:00:10Z'));
    grade(key, 3, { now: new Date('2026-12-01T00:00:10Z') });
    grade(`${wid(2)}:vi:r`, 3, { now: new Date('2026-11-30T23:59:58Z'), duration: 12 });
    grade(key, 3, { now: new Date('2026-12-01T00:00:20Z') });
    expect(readChunk('2026-11')).toHaveLength(1);
    expect(readChunk('2026-12')).toHaveLength(2);
  });

  it('a clock that was set back loses no grade', () => {
    vi.setSystemTime(new Date('2026-12-05T10:00:00Z'));
    gradeNow(4);
    reload();
    vi.setSystemTime(new Date('2026-12-02T10:00:00Z'));
    gradeNow(3);
    expect(getCard(key)[4]).toBe(2);
    expect(Object.values(readLog().months).flat()).toHaveLength(2);
  });
});
