// False friends: Learn batches (docs/STAGE3_SPEC.md §7; D39). Pure: no DOM, the time is passed in.
import { orderedFFPool } from '../lib/ff.js';
import { cardKey, cardsOf, getCard, MINUTE } from './store.js';
import { getDay, knownKeys, saveDay } from './today.js';

export const BATCH_SIZE = 10;
export const WARN_OVER = 20; // §7.1, D49: more than 20 words newly learned in one language on one study day

const timeOf = (now) => (now instanceof Date ? now.getTime() : now);

const learning = (arr) => arr[3] <= 1; // New or Learning

// Cards of the language that have been started but have not graduated yet, the first due first.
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
// Words newly learned today in `lang`: new when their batch started today, and graded at least once.
export function ffNewToday(lang, now) { return getDay(now).ff.new.filter((key) => key.split(':')[1] === lang && getCard(key)).length; }
export function batchWarning(lang, now) { return ffNewToday(lang, now) > WARN_OVER; }

const dueKeys = (lang, now) => unfinishedKeys(lang).filter((key) => getCard(key)[0] * MINUTE <= timeOf(now));

// Unfinished words of `lang` that still wait for their 1m / 10m step.
export function waitingCount(lang, now) { return unfinishedKeys(lang).length - dueKeys(lang, now).length; }

// How many words the next batch has (due ones, then new ones; at most `size`). 0 = nothing to show now.
export function nextBatchSize(lang, entries, stats, now, size = BATCH_SIZE) {
  return Math.min(size, dueKeys(lang, now).length + learnPool(lang, entries, stats).length);
}

// Starts a batch (D49): the unfinished words that are due now first, then new words up to `size`. Waiting words are not
// taken, so a batch always has a card to show. Counts the batch for the study day; null (and no count) when it is empty.
export function startBatch(lang, { entries, stats, now, size = BATCH_SIZE }) {
  const due = dueKeys(lang, now).slice(0, size);
  const fresh = learnPool(lang, entries, stats).slice(0, size - due.length).map((entry) => cardKey(entry.id, lang, 'f'));
  const keys = due.concat(fresh);
  if (!keys.length) return null;
  const day = getDay(now);
  day.ff.batches += 1;
  for (const key of keys) if (!day.ff.items.includes(key)) day.ff.items.push(key);
  for (const key of fresh) if (!day.ff.new.includes(key)) day.ff.new.push(key);
  saveDay(day);
  return { lang, keys, b: day.ff.batches, graded: [] };
}

// The position in the batch (D50, "3/10"): words already graded at least once in it, plus one, at most its size.
export function markGraded(batch, key) { if (batch.keys.includes(key) && !batch.graded.includes(key)) batch.graded.push(key); }
export function batchPosition(batch) { return Math.min(batch.keys.length, batch.graded.length + 1); }

// The batch's state at `now`: graduated cards (FSRS state Review, next due 1 day or more away), the card to show
// (a learning step that is due now first, then cards not yet seen) and how many cards wait for a step.
// When no card is due now the batch screen is "done" and shows how many come back in a few minutes (§7.1, D48);
// those words are the first of the next batch that starts after they are due (D49).
export function batchStatus(keys, now) {
  const t = timeOf(now);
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
