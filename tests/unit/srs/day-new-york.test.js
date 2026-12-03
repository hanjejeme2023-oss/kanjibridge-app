import { describe, expect, it } from 'vitest';
import { dayKey, dayStart, isDueToday, nextDayStart } from '../../../src/app/srs/day.js';

process.env.TZ = 'America/New_York';
// Local wall-clock time in New York (the TZ above).
const local = (y, m, d, h, min = 0) => new Date(y, m - 1, d, h, min, 0, 0);

describe('study day in America/New_York', () => {
  it('uses the New York time zone', () => {
    expect(new Date(Date.UTC(2026, 0, 15, 12)).getTimezoneOffset()).toBe(300);
  });

  it('puts 03:59 and 04:00 local in different days', () => {
    expect(dayKey(local(2026, 12, 2, 3, 59))).toBe('2026-12-01');
    expect(dayKey(local(2026, 12, 2, 4, 0))).toBe('2026-12-02');
    expect(dayKey(local(2026, 12, 2, 23, 59))).toBe('2026-12-02');
    expect(dayKey(local(2026, 12, 3, 0, 30))).toBe('2026-12-02');
  });

  it('counts a card due 03:30 tomorrow as due today', () => {
    const now = local(2026, 12, 2, 9, 0);
    expect(isDueToday(local(2026, 12, 3, 3, 30).getTime(), now)).toBe(true);
    expect(isDueToday(local(2026, 12, 3, 4, 0).getTime(), now)).toBe(false);
    expect(nextDayStart(now)).toBe(local(2026, 12, 3, 4, 0).getTime());
    expect(dayStart(now)).toBe(local(2026, 12, 2, 4, 0).getTime());
  });

  it('changes the day at 04:00 local on the spring DST day (2026-03-08)', () => {
    expect(dayKey(local(2026, 3, 8, 1, 59))).toBe('2026-03-07');
    expect(dayKey(local(2026, 3, 8, 3, 30))).toBe('2026-03-07');
    expect(dayKey(local(2026, 3, 8, 4, 0))).toBe('2026-03-08');
    expect(dayKey(local(2026, 3, 8, 5, 0))).toBe('2026-03-08');
    // The study day that ends on the DST morning is 23 hours long.
    const start = dayStart(local(2026, 3, 7, 12));
    expect(nextDayStart(local(2026, 3, 7, 12)) - start).toBe(23 * 3600000);
    expect(new Date(nextDayStart(local(2026, 3, 7, 12))).getHours()).toBe(4);
  });

  it('changes the day at 04:00 local on the autumn DST day (2026-11-01)', () => {
    expect(dayKey(local(2026, 11, 1, 1, 30))).toBe('2026-10-31');
    expect(dayKey(local(2026, 11, 1, 3, 59))).toBe('2026-10-31');
    expect(dayKey(local(2026, 11, 1, 4, 0))).toBe('2026-11-01');
    expect(nextDayStart(local(2026, 10, 31, 12)) - dayStart(local(2026, 10, 31, 12))).toBe(25 * 3600000);
  });
});
