// The learner's own numbers for the profile panel (D118). Reads the stored records only; no DOM access, no writes.
import { cardsOf, logMonths, readChunk } from './store.js';
import { ctx, fullOrder } from './context.js';
import { isMastered } from './scheduler.js';
import { dayKey, dayNumber, dayStartOfNumber } from './day.js';

export const RECENT_DAYS = 7;

// Study-day numbers of every graded answer -> how many (grade 0 is an import, not an answer).
export function answersByDay() {
  const days = new Map();
  for (const month of logMonths()) {
    const base = Date.parse(`${month}-01T00:00:00Z`);
    for (const row of readChunk(month)) {
      if (row[2] < 1) continue;
      const day = dayNumber(row.length === 8 ? row[0] : base + row[0] * 1000);
      days.set(day, (days.get(day) || 0) + 1);
    }
  }
  return days;
}

// Days in a row up to today. A day that is not over yet does not break the row.
export function streakOf(days, today) {
  let day = days.has(today) ? today : today - 1, n = 0;
  while (days.has(day)) { n++; day--; }
  return n;
}

export function studyStats(now) {
  const days = answersByDay(), today = dayNumber(now), recent = [];
  for (let day = today - RECENT_DAYS + 1; day <= today; day++) {
    const at = dayStartOfNumber(day);
    recent.push({ day: dayKey(at), at, n: days.get(day) || 0 });
  }
  return { today: days.get(today) || 0, streak: streakOf(days, today), recent };
}

// Reading cards, counted as in the header (習得): mastered, started but not mastered, all words.
export function wordStats(lang) {
  let mastered = 0, started = 0;
  for (const [id, arr] of Object.entries(cardsOf(lang))) {
    if (!id.endsWith(':r') || !ctx.has(id.slice(0, -2), lang) || !(arr[7] > 0)) continue;
    if (isMastered(arr)) mastered++; else started++;
  }
  return { mastered, started, total: fullOrder(lang).length };
}
