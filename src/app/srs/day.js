// The study day (docs/STAGE3_SPEC.md §4.3): 04:00 to 04:00 local time. No DOM access.
export let DAY_START_HOUR = 4;
export function setDayStart(hour) { DAY_START_HOUR = hour; }

const pad = (n) => String(n).padStart(2, '0');

// Local calendar date (y, m, d) of the study day that contains `now`.
function studyDate(now) {
  const d = new Date(now);
  // Local wall-clock hour decides, so DST days still change at 04:00 local.
  const base = d.getHours() < DAY_START_HOUR ? new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 12) : d;
  return [base.getFullYear(), base.getMonth(), base.getDate()];
}

// "YYYY-MM-DD" of the study day of `now` (a Date or ms).
export function dayKey(now) {
  const [y, m, d] = studyDate(now);
  return `${y}-${pad(m + 1)}-${pad(d)}`;
}

// Start (04:00 local) of the study day of `now`, in ms.
export function dayStart(now) {
  const [y, m, d] = studyDate(now);
  return new Date(y, m, d, DAY_START_HOUR, 0, 0, 0).getTime();
}

// Start (04:00 local) of the next study day, in ms.
export function nextDayStart(now) {
  const [y, m, d] = studyDate(now);
  return new Date(y, m, d + 1, DAY_START_HOUR, 0, 0, 0).getTime();
}

// A card is due today if its due time is before the next 04:00 boundary.
export function isDueToday(dueMs, now) { return dueMs < nextDayStart(now); }

export function dayNumber(now) {
  return Date.UTC(...studyDate(now)) / 86400000;
}

export function dayStartOfNumber(n) {
  const d = new Date(n * 86400000);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), DAY_START_HOUR).getTime();
}
