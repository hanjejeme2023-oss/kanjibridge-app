// kb_srs_day, kb_srs_known: today's new cards, extra places, skipped cards and the known list (§3.2, §5.5, §6.6).
import { S } from '../storage.js';
import { KEYS, LANGS, parseKey } from './store.js';
import { dayKey } from './day.js';
import { newPerDay } from './config.js';

const isPlainObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const strings = (value) => (Array.isArray(value) ? [...new Set(value.filter((x) => typeof x === 'string'))] : []);
const count = (value) => (Number.isInteger(value) && value >= 0 ? value : 0);

export function emptyDay(day) {
  return {
    day,
    zh: { new: [], extra: 0, base: 0, skipped: [] },
    vi: { new: [], extra: 0, base: 0, skipped: [] },
    ff: { batches: 0, items: [], new: [] },
  };
}

function normalise(raw, day) {
  if (!isPlainObject(raw) || raw.day !== day) return null;
  const out = emptyDay(day);
  for (const lang of LANGS) {
    const src = isPlainObject(raw[lang]) ? raw[lang] : {};
    out[lang] = { new: strings(src.new), extra: count(src.extra), base: count(src.base), skipped: strings(src.skipped).filter((k) => parseKey(k)?.lang === lang) };
  }
  const ff = isPlainObject(raw.ff) ? raw.ff : {};
  out.ff = { batches: count(ff.batches), items: strings(ff.items), new: strings(ff.new) };
  return out;
}

// Today's record; a new empty one (written) when the study day has changed (§4.3).
export function getDay(now) {
  const day = dayKey(now);
  const found = normalise(S.get(KEYS.day, null), day);
  if (found) return found;
  const fresh = emptyDay(day);
  S.set(KEYS.day, fresh);
  return fresh;
}

export function saveDay(rec) { return S.set(KEYS.day, rec); }

// Writes an empty record for today (Reset, §9).
export function resetDay(now) { const fresh = emptyDay(dayKey(now)); S.set(KEYS.day, fresh); return fresh; }

// A new reading card is "introduced" when it is first shown (§5.1 item 5).
export function introduce(lang, wordId, now) {
  const rec = getDay(now);
  if (rec[lang].new.includes(wordId)) return false;
  rec[lang].new.push(wordId);
  saveDay(rec);
  return true;
}

// New cards learned today: introduced and neither skipped nor marked "Already know" (those use no place, §5.5, D47).
function learnedNew(lang, ld) {
  const free = new Set([...ld.skipped, ...knownKeys()]);
  return ld.new.filter((id) => !free.has(`${id}:${lang}:r`)).length;
}

// Today's places without "+5": the daily number, or what was already learned when "+5" was pressed, if that is more (D51).
const regularPlaces = (lang, ld, mode = 'main') => Math.max(newPerDay(mode, lang), ld.base);

// §5.1 item 5: how many more new cards may be introduced today.
export function newPlacesLeft(lang, ld, mode = 'main') { return Math.max(0, regularPlaces(lang, ld, mode) + ld.extra - learnedNew(lang, ld)); }

// §6.7: `n` more new cards for today, always (D51): also when the daily number is now lower than what was learned.
export function addExtraNew(lang, n = 5, now) {
  const rec = getDay(now), ld = rec[lang];
  ld.base = Math.max(ld.base, learnedNew(lang, ld) - ld.extra);
  ld.extra += n;
  saveDay(rec);
  return ld.extra;
}

// §6.7, D53: "Expect more reviews from tomorrow." only when the learner added new cards with "+5" beyond the daily number
// and more than 20 new cards were learned today in this language.
export const NOTE_OVER = 20;
export function moreReviewsNote(lang, now) {
  const ld = getDay(now)[lang], learned = learnedNew(lang, ld);
  return ld.extra > 0 && learned > regularPlaces(lang, ld) && learned > NOTE_OVER;
}

// ---- Skip today (D37) ----

export function skipToday(key, now) {
  const k = parseKey(key);
  if (!k) return false;
  const rec = getDay(now);
  if (rec[k.lang].skipped.includes(key)) return false;
  rec[k.lang].skipped.push(key);
  saveDay(rec);
  return true;
}

// Valid for the whole study day; after the day boundary the list is already empty, so this does nothing.
export function undoSkip(key, now) {
  const k = parseKey(key);
  if (!k) return false;
  const rec = getDay(now);
  const list = rec[k.lang].skipped;
  const i = list.indexOf(key);
  if (i < 0) return false;
  list.splice(i, 1);
  saveDay(rec);
  return true;
}

export function skippedList(lang, now) { return getDay(now)[lang].skipped.slice(); }

// ---- Already know (SRS-22) ----

export function knownKeys() {
  return strings(S.get(KEYS.known, [])).filter((k) => parseKey(k));
}

export function markKnown(key) {
  if (!parseKey(key)) return false;
  const list = knownKeys();
  if (list.includes(key)) return false;
  list.push(key);
  S.set(KEYS.known, list);
  return true;
}

export function restoreKnown(key) {
  const list = knownKeys();
  const i = list.indexOf(key);
  if (i < 0) return false;
  list.splice(i, 1);
  S.set(KEYS.known, list);
  return true;
}

export function knownList(lang) { return knownKeys().filter((k) => parseKey(k).lang === lang); }
