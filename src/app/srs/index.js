// The SRS API of docs/STAGE3_SPEC.md §4.2, in one place. No DOM access; the time is passed in.
import { estimateDay, estimateToday } from './estimate.js';
import { newPerDay } from './config.js';
import { todayQueue } from './queue.js';

export { grade, preview, retrievability, stability, memory } from './scheduler.js';
export { todayQueue, togetherQueue } from './queue.js';
export { newPerDay, setNewPerDay, listeningOn, setListening } from './config.js';
export { markKnown, restoreKnown, knownList, skipToday, undoSkip, skippedList, addExtraNew } from './today.js';
export { gradeWithHistory, knownWithHistory, skipWithHistory, undo, canUndo, pruneHistory, removeStep, lastStep } from './undo.js';
export { dayKey } from './day.js';
export { lastStudied } from './store.js';

// §6.8: "about {day} min a day" for the language's setting, and "about {today} min" for today's queue.
export function estimate(lang, { now, mode = 'main', items } = {}) {
  return {
    day: estimateDay(lang, newPerDay(mode, lang), { now }),
    today: estimateToday(items ?? todayQueue(lang, { now, mode })),
  };
}
