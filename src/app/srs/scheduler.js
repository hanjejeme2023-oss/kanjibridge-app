// D79–85: nominal intervals for buttons, fuzzed due times for learning.
import { createScheduler, newCard, BIRTH_INTERVAL, YOUNG_DAYS, Rating, State } from '../../srs/sm2.js';
import { MINUTE, LANGS, appendLogEntry, cardsOf, fromArray, getCard, parseKey, putCard, putCards, refreshStore, toArray } from './store.js';
import { listeningOn, deck } from './config.js';
import { nextDayStart } from './day.js';
import { assertStudyReady } from './upgrade.js';

export { Rating, State };
export const GRADES = Object.values(Rating);
export const timeOf = Number;
export const scheduler = () => createScheduler(deck());
export function loadCard(key, now) {
  assertStudyReady();
  const a = getCard(key);
  return a ? fromArray(a) : newCard(Number(now));
}

export function grade(key, rating, { now, duration = 0 } = {}) {
  assertStudyReady();
  const k = parseKey(key);
  if (!k) throw new Error(`invalid card key ${key}`);
  if (!GRADES.includes(rating)) throw new Error(`invalid rating ${rating}`);
  refreshStore(); // another tab may have graded since
  const stored = getCard(key);
  // Never before the card's last review: a sync can bring one that is later than the reveal of this answer.
  const at = Math.max(Number(now), stored?.[7] ? Math.round(stored[7] * MINUTE) + 1 : 0);
  const before = loadCard(key, at);
  const { card, entry } = scheduler().answerCard(before, key, rating, at);
  let born = !!(stored && stored[8] === 1);
  let listening = null;
  if (k.type === 'r' && !born && card.ivl >= BIRTH_INTERVAL && listeningOn(k.lang)) {
    born = true;
    const lKey = `${k.wordId}:${k.lang}:l`;
    if (!getCard(lKey)) listening = [lKey, toArray(newCard(nextDayStart(at, deck().dayStart)))];
  }
  const next = toArray(card, born);
  putCard(key, next);
  if (listening) putCard(listening[0], listening[1]);
  const logged = appendLogEntry(key, rating, at, duration, entry);
  // `prev`, `next` and `log` are what Stage 3.1 undo needs; `log` is null when the log write was dropped.
  return { card, intervalMs: entry.ivl < 0 ? -entry.ivl * 1000 : entry.ivl * 86400000, born: !!listening, prev: stored ? stored.slice() : null, next, log: logged };
}

// D121: puts back a listening card that an earlier sync deleted by mistake. A reading card is marked as having one, and
// undo takes the mark away together with the card, so a mark without a card can only be that loss.
export function restoreListening(now) {
  let count = 0;
  for (const lang of LANGS) if (listeningOn(lang)) {
    const cards = cardsOf(lang), due = toArray(newCard(nextDayStart(Number(now), deck().dayStart)));
    const lost = Object.entries(cards).filter(([id, arr]) => id.endsWith(':r') && arr[8] === 1 && !cards[`${id.slice(0, -2)}:l`])
      .map(([id]) => [`${id.slice(0, -2)}:${lang}:l`, due.slice()]);
    if (lost.length && putCards(lang, lost)) count += lost.length;
  }
  return count;
}

// §4.2 preview: the four next intervals in ms ([Again, Hard, Good, Easy]), without writing.
export function preview(key, now) {
  const at = Number(now);
  return scheduler().previewIntervals(loadCard(key, at), key, at).map(p => p.secs * 1000);
}

export function memory(key) {
  const card = loadCard(key, 0);
  return { ...card, lastReview: card.last || null };
}

export const isMastered = arr => !!arr && arr[1] >= YOUNG_DAYS;
