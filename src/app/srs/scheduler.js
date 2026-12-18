// FSRS scheduling (docs/STAGE3_SPEC.md §4). Pure: no DOM access, the time is passed in.
import { createEmptyCard, fsrs, FSRSVersion, generatorParameters, Rating, State } from 'ts-fsrs';
import { appendLogEntry, fromArray, getCard, parseKey, putCard, toArray } from './store.js';
import { listeningOn, retention } from './config.js';
import { nextDayStart } from './day.js';

export { Rating, State, FSRSVersion };

export const LEARNING_STEPS = ['1m', '10m'];
export const RELEARNING_STEPS = ['10m'];
export const MAXIMUM_INTERVAL = 36500;
export const ENABLE_FUZZ = true;
export const BIRTH_STABILITY = 7; // days (§5.6)
export const MASTERED_STABILITY = 21; // days (§3.5)
export const GRADES = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy];

const ms = (now) => (now instanceof Date ? now.getTime() : Number(now));
const toDate = (now) => (now instanceof Date ? now : new Date(now));

export function parameters(requestRetention = retention()) {
  return generatorParameters({
    request_retention: requestRetention,
    maximum_interval: MAXIMUM_INTERVAL,
    enable_fuzz: ENABLE_FUZZ,
    enable_short_term: true,
    learning_steps: LEARNING_STEPS,
    relearning_steps: RELEARNING_STEPS,
  });
}

// One scheduler per retention value; a new one is made when the owner changes the retention (§4.1).
let current = null;
export function scheduler() {
  const r = retention();
  if (!current || current.r !== r) current = { r, f: fsrs(parameters(r)) };
  return current.f;
}

// A stored record as a ts-fsrs Card. A last review after `at` (the clock was set back) counts as `at`:
// ts-fsrs refuses a negative elapsed time, and the grade would be lost.
function cardAt(arr, at) {
  const card = fromArray(arr);
  if (card.last_review && card.last_review > at) card.last_review = new Date(at);
  return card;
}

// The ts-fsrs Card of `key`: the stored one, or a new empty card due `now`.
export function loadCard(key, now) {
  const arr = getCard(key);
  return arr ? cardAt(arr, toDate(now)) : createEmptyCard(toDate(now));
}

// §4.2 grade: applies FSRS, writes the card, then one log entry, and runs the listening birth check (§5.6).
export function grade(key, rating, { now, duration = 0 } = {}) {
  const k = parseKey(key);
  if (!k) throw new Error(`invalid card key ${key}`);
  if (!GRADES.includes(rating)) throw new Error(`invalid rating ${rating}`);
  const at = toDate(now);
  const stored = getCard(key);
  const before = loadCard(key, at);
  const { card } = scheduler().next(before, at, rating);
  let born = !!(stored && stored[8] === 1);
  let listening = null;
  if (k.type === 'r' && !born && card.stability >= BIRTH_STABILITY && listeningOn(k.lang)) {
    born = true;
    const lKey = `${k.wordId}:${k.lang}:l`;
    if (!getCard(lKey)) listening = [lKey, toArray(createEmptyCard(new Date(nextDayStart(at))))];
  }
  const next = toArray(card, born);
  putCard(key, next);
  if (listening) putCard(listening[0], listening[1]);
  const logged = appendLogEntry(key, rating, at.getTime(), duration);
  // `prev`, `next` and `log` are what Stage 3.1 undo needs; `log` is null when the log write was dropped.
  return { card, intervalMs: card.due.getTime() - at.getTime(), born: !!listening, prev: stored ? stored.slice() : null, next, log: logged };
}

// §4.2 preview: the four next intervals in ms ([Again, Hard, Good, Easy]), without writing.
export function preview(key, now) {
  const at = toDate(now);
  const result = scheduler().repeat(loadCard(key, at), at);
  return GRADES.map((g) => result[g].card.due.getTime() - at.getTime());
}

const reviewed = (arr) => !!arr && arr[3] !== State.New && arr[7] > 0;

// §4.2 retrievability: R (0–1), null for a card never reviewed.
export function retrievability(key, now) {
  return retrievabilityOf(getCard(key), now);
}

export function retrievabilityOf(arr, now) {
  if (!reviewed(arr)) return null;
  return scheduler().get_retrievability(cardAt(arr, toDate(now)), toDate(now), false);
}

// §4.2 stability: S in days, null for a new card.
export function stability(key) {
  const arr = getCard(key);
  return reviewed(arr) ? arr[1] : null;
}

// §4.2 memory: everything the owner panel shows about one card.
export function memory(key, now) {
  const arr = getCard(key);
  if (!arr) return { R: null, S: null, D: null, state: State.New, due: null, lastReview: null, reps: 0, lapses: 0 };
  return {
    R: retrievabilityOf(arr, now),
    S: reviewed(arr) ? arr[1] : null,
    D: reviewed(arr) ? arr[2] : null,
    state: arr[3],
    due: arr[0] * 60000,
    lastReview: arr[7] ? arr[7] * 60000 : null,
    reps: arr[4],
    lapses: arr[5],
  };
}

export const isMastered = (arr) => reviewed(arr) && arr[1] >= MASTERED_STABILITY;
export { ms as timeOf };
