// False friends: Learn batches (docs/STAGE3_SPEC.md §7; D39). Pure: no DOM, the time is passed in.
import { orderedFFPool } from '../lib/ff.js';
import { cardKey, cardsOf, getCard, MINUTE } from './store.js';
import { getDay, knownKeys, saveDay } from './today.js';

export const BATCH_SIZE = 10;
export const WARN_AFTER_BATCHES = 2; // §7.1: starting the third batch of a study day warns (over 20 words)

const learning = (arr) => arr[3] <= 1; // New or Learning

// Cards of the language that have been started but have not graduated yet (they come first in the next session).
export function unfinishedKeys(lang) {
  const known = new Set(knownKeys());
  return Object.entries(cardsOf(lang))
    .filter(([id, arr]) => id.endsWith(':f') && learning(arr))
    .map(([id, arr]) => ({ key: cardKey(id.slice(0, -2), lang, 'f'), due: arr[0] }))
    .filter((row) => !known.has(row.key))
    .sort((a, b) => a.due - b.due || a.key.localeCompare(b.key))
    .map((row) => row.key);
}

// False friends of the language with no f card yet and not "Already know", in the order of today's pool.
export function learnPool(lang, entries, stats) {
  const known = new Set(knownKeys()), have = cardsOf(lang);
  return orderedFFPool(entries, lang, stats).filter((entry) => !have[`${entry.id}:f`] && !known.has(cardKey(entry.id, lang, 'f')));
}

export function ffBatchesToday(now) { return getDay(now).ff.batches; }
export function ffLearnedToday(lang, now) { return getDay(now).ff.items.filter((key) => key.split(':')[1] === lang).length; }
export function batchWarning(now) { return ffBatchesToday(now) >= WARN_AFTER_BATCHES; }

// How many words the next batch has (unfinished first, then new ones; at most `size`).
export function nextBatchSize(lang, entries, stats, size = BATCH_SIZE) {
  return Math.min(size, unfinishedKeys(lang).length + learnPool(lang, entries, stats).length);
}

// Starts a batch: unfinished cards first, then new words up to `size`. Counts the batch for the study day.
export function startBatch(lang, { entries, stats, now, size = BATCH_SIZE }) {
  const unfinished = unfinishedKeys(lang).slice(0, size);
  const fresh = learnPool(lang, entries, stats).slice(0, size - unfinished.length).map((entry) => cardKey(entry.id, lang, 'f'));
  const keys = unfinished.concat(fresh);
  if (!keys.length) return null;
  const day = getDay(now);
  day.ff.batches += 1;
  for (const key of keys) if (!day.ff.items.includes(key)) day.ff.items.push(key);
  saveDay(day);
  return { lang, keys, b: day.ff.batches };
}

// The batch's state at `now`: graduated cards (FSRS state Review, next due 1 day or more away), the card to show
// (a learning step that is due now first, then cards not yet seen) and how many cards wait for a step.
// When no card is due now the batch screen is "done" and shows how many come back in a few minutes (builder decision QB2:
// the approved strings and screenshots show this screen; those words are the first of the next batch).
export function batchStatus(keys, now) {
  const t = now instanceof Date ? now.getTime() : now;
  const rows = keys.map((key) => {
    const arr = getCard(key);
    return { key, graduated: !!arr && !learning(arr), unseen: !arr, due: arr ? arr[0] * MINUTE : 0 };
  });
  const open = rows.filter((row) => !row.graduated);
  const dueNow = open.filter((row) => !row.unseen && row.due <= t).sort((a, b) => a.due - b.due);
  const unseen = open.filter((row) => row.unseen);
  const next = (dueNow[0] || unseen[0] || null)?.key || null;
  return {
    total: keys.length,
    graduated: rows.length - open.length,
    next,
    waiting: next ? 0 : open.length,
    done: next === null,
  };
}
