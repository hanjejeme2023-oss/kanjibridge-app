// D123: over time zones, start hours and old records, a review waits one study day at most, never comes early
// after a normal trip, and the queue never changes a stored record.
import { afterEach, beforeEach, expect, it } from 'vitest';
import { setup, wid, at, seed, DAY } from '../srs/fixture.js';
import { todayQueue } from '../../../src/app/srs/queue.js';
import { setNewPerDay } from '../../../src/app/srs/config.js';
import { dayNumber, dayStartOfNumber, setDayStart } from '../../../src/app/srs/day.js';
import { boxToCard } from '../../../src/app/srs/migrate.js';
import { getCard, putCard } from '../../../src/app/srs/store.js';

const key = `${wid(1)}:vi:r`, HOUR = 3600000;
const go = (tz, hour = 4) => { process.env.TZ = tz; setDayStart(hour); };
beforeEach(() => { go('Asia/Tokyo'); setup(); setNewPerDay('main', 'vi', 0); });
afterEach(() => go('Asia/Tokyo'));
const shown = (t) => todayQueue('vi', { now: t }).some((i) => i.key === key);
// Noon of a study day in the current zone.
const noon = (n) => dayStartOfNumber(n, 12);
const firstDay = (from) => { for (let n = from; n < from + 60; n++) if (shown(noon(n))) return n; return null; };

const ZONES = ['Asia/Tokyo', 'Asia/Ho_Chi_Minh', 'Europe/Paris', 'America/New_York', 'Pacific/Honolulu', 'Pacific/Auckland'];
const review = (last, ivl, hour) => seed(key, { last, ivl, due: dayStartOfNumber(dayNumber(last, hour) + ivl, hour) });

it('no trip: every review comes exactly on its day', () => {
  for (const tz of ZONES) for (const hour of [0, 4, 6]) for (const ivl of [1, 3, 30]) for (let h = 0; h < 24; h++) {
    go(tz, hour);
    const last = at(2026, 12, 10, h, 30);
    review(last, ivl, hour);
    expect(firstDay(dayNumber(last)), `${tz} ${hour} ${ivl} ${h}`).toBe(dayNumber(last) + ivl);
  }
});

it('any trip or start hour: never before the interval, at most one day after the due day, record unchanged', () => {
  for (const a of ZONES) for (const b of ZONES) for (const [from, to] of [[4, 4], [4, 6], [4, 0]]) for (const ivl of [1, 3, 30]) for (let h = 0; h < 24; h += 3) {
    go(a, from);
    const last = at(2026, 12, 10, h, 30);
    const record = review(last, ivl, from);
    go(b, to);
    const name = `${a} > ${b}, ${from} > ${to}, ${ivl} days, ${h}:30`;
    const dueDay = dayNumber(record[0] * 60000), first = firstDay(dayNumber(last));
    expect(first - dueDay, name).toBeGreaterThanOrEqual(0);
    expect(first - dueDay, name).toBeLessThanOrEqual(1);
    expect(first - dayNumber(last), name).toBeGreaterThanOrEqual(ivl);
    expect(shown(noon(first + 1)), name).toBe(true);
    expect(getCard(key), name).toEqual(record);
  }
});

it('two devices in different zones: each shows the review on its own next day', () => {
  review(at(2026, 12, 10, 20), 1, 4);
  expect(shown(at(2026, 12, 10, 22))).toBe(false);
  go('Asia/Ho_Chi_Minh');
  expect(shown(at(2026, 12, 10, 22))).toBe(false);
  expect(shown(at(2026, 12, 11, 8))).toBe(true);
  go('Asia/Tokyo');
  expect(shown(at(2026, 12, 11, 8))).toBe(true);
});

it('records of the old app and records already late come on their day, or one day after at most', () => {
  const now = at(2026, 12, 10, 12);
  for (let box = 1; box <= 5; box++) for (let h = 0; h < 48; h++) {
    const due = now + h * HOUR, record = boxToCard({ box, due }, now);
    putCard(key, record);
    const first = firstDay(dayNumber(due));
    expect(first - dayNumber(due), `${box} ${h}`).toBeLessThanOrEqual(1);
    expect(shown(due + 2 * DAY)).toBe(true);
  }
  // A due day before the usual one (not written by this version): shown when late, not held again.
  seed(key, { last: at(2026, 12, 10, 12), ivl: 10, due: at(2026, 12, 15, 4) });
  expect(firstDay(dayNumber(at(2026, 12, 10, 12)))).toBe(dayNumber(at(2026, 12, 15, 4)));
  expect(shown(at(2026, 12, 19, 12))).toBe(true);
});
