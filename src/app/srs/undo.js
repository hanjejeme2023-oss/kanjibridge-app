// Undo (docs/STAGE3_1_SPEC.md §4, D55, D59–D62). The only writer of kb_srs_undo. No DOM access; the time is passed in.
//
// A step is one grade, one "Already know" or one "Skip today" of the current study day. The history is stored, so it
// survives a reload; it is read from storage at every press (never from a cache).
//   { "v": 1, "day": "YYYY-MM-DD", "steps": [ step, … ] }                       newest last
//   grade: { t:'g', k, g:1-4, p: CardArray|null, a: CardArray, l?:1, m?, e?, ff?:{ row, b } }
//   known: { t:'k', k }      skip: { t:'s', k }
import { S } from '../storage.js';
import { cleanFFStats } from '../lib/results.js';
import { KEYS, deleteCard, getCard, isCardArray, parseKey, putCard, removeLogEntry, resetStoreCache } from './store.js';
import { grade } from './scheduler.js';
import { markKnown, restoreKnown, skipToday, undoSkip } from './today.js';
import { dayKey } from './day.js';
import { clearEstimateCache } from './estimate.js';
import { assertStudyReady } from './upgrade.js';

const FF_KEY = 'kb_ffcard';
const ms = (now) => (now instanceof Date ? now.getTime() : Number(now));
const isPlainObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const sameArray = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]);
const clone = (value) => JSON.parse(JSON.stringify(value));

function validStep(step) {
  if (!isPlainObject(step) || !parseKey(step.k)) return false;
  if (step.t === 'k' || step.t === 's') return true;
  if (step.t !== 'g' || !Number.isInteger(step.g) || step.g < 1 || step.g > 4) return false;
  if (!isCardArray(step.a) || (step.p !== null && !isCardArray(step.p))) return false;
  if (step.m !== undefined && (typeof step.m !== 'string' || !Array.isArray(step.e) || step.e.length !== 8)) return false;
  return true;
}

// The stored history, or null when there is none or it is unreadable.
function readHistory() {
  const raw = S.get(KEYS.undo, null);
  if (!isPlainObject(raw) || raw.v !== 1 || typeof raw.day !== 'string' || !Array.isArray(raw.steps)) return null;
  return { v: 1, day: raw.day, steps: raw.steps };
}

// Writes the history. Empty: the key is removed. If storage refuses it, the key is removed too: never a history with a
// hole (§4.3). Returns whether the history is stored.
function writeHistory(history) {
  if (!history.steps.length) { S.remove(KEYS.undo); return false; }
  if (S.set(KEYS.undo, history)) return true;
  S.remove(KEYS.undo);
  return false;
}

function push(step, at) {
  const day = dayKey(at);
  let history = readHistory();
  if (!history || history.day !== day) history = { v: 1, day, steps: [] };
  history.steps = history.steps.filter(validStep);
  history.steps.push(step);
  writeHistory(history);
}

// §4.3: is there something to undo at `now`? A history of another study day counts as empty.
export function canUndo(now) {
  const history = readHistory();
  return !!history && history.day === dayKey(ms(now)) && history.steps.some(validStep);
}

// §4.3: removes a history of another study day (called at the load and at each render).
export function pruneHistory(now) {
  const history = readHistory();
  if (history && history.day !== dayKey(ms(now))) S.remove(KEYS.undo);
  else if (!history && S.size(KEYS.undo)) S.remove(KEYS.undo);
}

// The newest step (for the screen to show), or null.
export function lastStep(now) {
  const history = readHistory();
  if (!history || history.day !== dayKey(ms(now))) return null;
  const steps = history.steps.filter(validStep);
  return steps.length ? steps[steps.length - 1] : null;
}

// ---------- the miss / ok counts of False friends Learn (kb_ffcard, §4.2 row 9) ----------

function bumpFF(key, again) {
  const k = parseKey(key), id = `${k.wordId}:${k.lang}`;
  const stats = cleanFFStats(S.get(FF_KEY, {}));
  const row = stats[id] ? { ...stats[id] } : null;
  const next = stats[id] || { miss: 0, ok: 0 };
  if (again) next.miss++; else next.ok++;
  stats[id] = next;
  S.set(FF_KEY, stats);
  return { row, stats };
}

function restoreFF(key, row) {
  const k = parseKey(key), id = `${k.wordId}:${k.lang}`;
  const stats = cleanFFStats(S.get(FF_KEY, {}));
  if (row) stats[id] = { miss: row.miss, ok: row.ok }; else delete stats[id];
  S.set(FF_KEY, stats);
  return stats;
}

// A write that storage refused (§4.3): warn, drop the stale cache, and tell undo() to keep the history unchanged.
function failed(step, why) {
  console.warn(`kanjibridge: undo of ${step.k} skipped, ${why}; the history is unchanged`);
  resetStoreCache();
  return { failed: true };
}

// ---------- the three steps ----------

// §4.2: grade() with its history step. `clickedAt` is the real time of the click (the study day of the step); `now` is the
// time the answer was revealed (the time SM-2 and the log use). `ff: { batch }` marks a False friends Learn grade: the miss /
// ok counts are written here and the batch as it was before the grade is kept in the step.
// Order of writes: card, log, kb_ffcard, then the history.
export function gradeWithHistory(key, rating, { now, duration = 0, clickedAt = now, ff = null } = {}) {
  const result = grade(key, rating, { now, duration });
  const step = { t: 'g', k: key, g: rating, p: result.prev, a: result.next };
  if (result.born) step.l = 1;
  if (result.log) { step.m = result.log.month; step.e = result.log.entry; }
  let stats = null;
  if (ff) {
    const bumped = bumpFF(key, rating === 1);
    stats = bumped.stats;
    step.ff = { row: bumped.row, b: ff.batch ? clone(ff.batch) : null };
  }
  push(step, ms(clickedAt));
  return { ...result, stats };
}

// §4.1 "Already know": returns whether the card was marked.
export function knownWithHistory(key, now) {
  assertStudyReady();
  if (!markKnown(key)) return false;
  push({ t: 'k', k: key }, ms(now));
  return true;
}

// §4.1 "Skip today": returns whether the card was skipped.
export function skipWithHistory(key, now) {
  assertStudyReady();
  if (!skipToday(key, now)) return false;
  push({ t: 's', k: key }, ms(now));
  return true;
}

// The toast's Undo and the lists' Restore / Undo take the matching step out of the history (§4.1).
export function removeStep(type, key) {
  const history = readHistory();
  if (!history) return false;
  for (let i = history.steps.length - 1; i >= 0; i--) {
    const step = history.steps[i];
    if (isPlainObject(step) && step.t === type && step.k === key) {
      history.steps.splice(i, 1);
      writeHistory(history);
      return true;
    }
  }
  return false;
}

// ---------- ↶ ----------

// §4.3 safety check, then §4.2: restores rows 1–3 and 9 of one grade. Returns the stats of kb_ffcard (Learn) or true; false
// when something else has changed the data (the caller removes the history and changes nothing more).
function undoGrade(step) {
  const now = getCard(step.k);
  if (!sameArray(now, step.a)) return false;
  const k = parseKey(step.k), lKey = `${k.wordId}:${k.lang}:l`;
  if (step.l) {
    const listening = getCard(lKey);
    if (listening && (listening[3] !== 0 || listening[4] !== 0 || listening[7] !== 0)) return false;
  }
  // N3: a card write that storage refuses leaves the history as it is (the caller changes nothing more); nothing is half done.
  const written = (() => {
    try { return step.p === null ? deleteCard(step.k) : putCard(step.k, step.p); } catch { return false; }
  })();
  if (!written) return failed(step, 'the card could not be written');
  if (step.l && !deleteCard(lKey)) {
    putCard(step.k, step.a); // put the grade back: a card restored without its listening card removed would be a hole
    return failed(step, 'the listening card could not be removed');
  }
  if (step.m) removeLogEntry(step.m, step.e);
  const stats = step.ff ? restoreFF(step.k, step.ff.row) : null;
  clearEstimateCache();
  return { stats };
}

// ↶: takes back the newest step. Returns what it did, `{ type, key, step, stats?, batch? }`, or null when there was nothing
// to undo (or the data had been changed by someone else: the history is then removed and nothing else changes).
// A known or skip step whose card is no longer in its list is dropped and the next step is taken (§4.3).
export function undo(now) {
  assertStudyReady();
  const at = ms(now);
  resetStoreCache();
  clearEstimateCache();
  const history = readHistory();
  if (!history) { pruneHistory(at); return null; }
  if (history.day !== dayKey(at)) { S.remove(KEYS.undo); return null; }
  while (history.steps.length) {
    const step = history.steps.pop();
    if (!validStep(step)) continue;
    let done = null;
    if (step.t === 'g') {
      const result = S.strict(() => undoGrade(step));
      if (result && result.failed) return null; // storage refused a write: the history stays as it was
      if (!result) { S.remove(KEYS.undo); return null; }
      done = { type: 'grade', key: step.k, step, stats: result.stats, batch: step.ff ? step.ff.b : null };
    } else if (step.t === 'k') {
      if (restoreKnown(step.k)) done = { type: 'known', key: step.k, step };
    } else if (undoSkip(step.k, at)) {
      done = { type: 'skip', key: step.k, step };
    }
    if (done) { writeHistory(history); return done; }
  }
  S.remove(KEYS.undo);
  return null;
}
