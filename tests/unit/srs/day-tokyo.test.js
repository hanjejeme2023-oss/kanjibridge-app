import { describe, expect, it } from 'vitest';
import { dayKey, isDueToday, nextDayStart } from '../../../src/app/srs/day.js';

process.env.TZ = 'Asia/Tokyo';
const local = (y, m, d, h, min = 0) => new Date(y, m - 1, d, h, min, 0, 0);

describe('study day in Asia/Tokyo', () => {
  it('uses the Tokyo time zone', () => {
    expect(new Date(Date.UTC(2026, 0, 15, 12)).getTimezoneOffset()).toBe(-540);
  });

  it('puts 03:59 and 04:00 local in different days', () => {
    expect(dayKey(local(2027, 1, 1, 3, 59))).toBe('2026-12-31');
    expect(dayKey(local(2027, 1, 1, 4, 0))).toBe('2027-01-01');
  });

  it('counts a card due 03:30 tomorrow as due today', () => {
    const now = local(2026, 12, 2, 21, 0);
    expect(isDueToday(local(2026, 12, 3, 3, 30).getTime(), now)).toBe(true);
    expect(isDueToday(local(2026, 12, 3, 4, 0).getTime(), now)).toBe(false);
    expect(nextDayStart(now)).toBe(Date.UTC(2026, 11, 2, 19, 0));
  });

  it('keeps the local date while UTC is already the previous day', () => {
    // 2026-12-02 05:00 Tokyo = 2026-12-01 20:00 UTC.
    expect(dayKey(new Date(Date.UTC(2026, 11, 1, 20, 0)))).toBe('2026-12-02');
  });
});
