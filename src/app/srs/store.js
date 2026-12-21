// Stage 3 SRS records (docs/STAGE3_SPEC.md §3). No DOM access; every write goes through S.set.
import { S } from '../storage.js';

export const LANGS = ['zh', 'vi'];
export const TYPES = ['r', 'l', 'f'];
export const MINUTE = 60000;

export const KEYS = {
  cards: (lang) => `kb_fsrs_${lang}`,
  revkeys: 'kb_revkeys',
  revlogPrefix: 'kb_revlog_',
  known: 'kb_srs_known',
  day: 'kb_srs_day',
  cfg: 'kb_srs_cfg',
  ui: 'kb_srs_ui',
  meta: 'kb_srs_meta',
  undo: 'kb_srs_undo', version: 'kb_sm2_version', legacyFsrs: 'kb_legacyFsrs',
};

// §3.7 storage guard thresholds (characters of all kb_ keys, names included).
export const GUARD_LIMIT = 4_000_000;
export const GUARD_TARGET = 3_500_000;
export const DURATION_CAP = 120;

const REVLOG_RE = /^kb_revlog_(\d{4})-(\d{2})$/;
const isPlainObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const isInt = (value) => Number.isInteger(value) && value >= 0;
const isNum = (value) => typeof value === 'number' && Number.isFinite(value);

// ---------- card keys (§3.1) ----------

export function cardKey(wordId, lang, type) { return `${wordId}:${lang}:${type}`; }

export function parseKey(key) {
  if (typeof key !== 'string') return null;
  const parts = key.split(':');
  if (parts.length !== 3) return null;
  const [wordId, lang, type] = parts;
  if (!wordId || !LANGS.includes(lang) || !TYPES.includes(type)) return null;
  return { wordId, lang, type };
}

// ---------- CardArray (§3.3) ----------

const round4 = (value) => Math.round(value * 10000) / 10000;
export const toMin = (ms) => Math.round(ms / MINUTE);
// The last review is rounded down: a time in the future would give ts-fsrs a negative elapsed time at 00:00 UTC (G3-F5).
export const lastToMin = (ms) => Math.floor(ms / MINUTE);

export function isCardArray(value) {
  if (!Array.isArray(value) || (value.length !== 8 && value.length !== 9)) return false;
  const [dueMin, s, d, st, reps, lapses, step, lastMin, born] = value;
  return isInt(dueMin) && isNum(s) && s >= 0 && isNum(d) && d >= 0
    && Number.isInteger(st) && st >= 0 && st <= 3
    && isInt(reps) && isInt(lapses) && isInt(step) && isInt(lastMin)
    && (value.length === 8 || born === 1);
}

// Limits of the numbers a real record can hold (ts-fsrs: S 0.001–36,500 days, D 1–10, at most 36,500 days ahead).
const MAX_MIN = Date.UTC(2200, 0, 1) / MINUTE;
const clampTo = (value, min, max) => Math.min(max, Math.max(min, value));
const whole = (value, max) => clampTo(Math.floor(value), 0, max);

// §3.8: a stored value -> a CardArray ts-fsrs can always work with, or null when the record is skipped.
// A wrong type, length or state is skipped; an impossible number is repaired (an impossible date means due now).
export function readCardArray(value) {
  if (!Array.isArray(value) || (value.length !== 8 && value.length !== 9)) return null;
  if (!value.slice(0, 8).every(isNum) || !Number.isInteger(value[3]) || value[3] < 0 || value[3] > 3) return null;
  const [dueMin, s, d, state, reps, lapses, step, lastMin, born] = value;
  const minute = (v) => (v > MAX_MIN ? 0 : whole(v, MAX_MIN));
  const arr = [
    minute(dueMin), state === 0 ? 0 : clampTo(s, 0.001, 36500), state === 0 ? 0 : clampTo(d, 1, 10), state, // a New card has no S and D yet
    whole(reps, 1e6), whole(lapses, 1e6), whole(step, 9), minute(lastMin),
  ];
  if (born === 1) arr.push(1);
  return arr.length === value.length && arr.every((v, i) => v === value[i]) ? value : arr;
}

// CardArray -> ts-fsrs Card. elapsed_days (deprecated in ts-fsrs) and scheduled_days are recomputed.
export function fromArray(arr) {
  const [dueMin, stability, difficulty, state, reps, lapses, step, lastMin] = arr;
  const card = {
    due: new Date(dueMin * MINUTE),
    stability,
    difficulty,
    elapsed_days: 0,
    scheduled_days: lastMin ? Math.max(0, Math.floor((dueMin - lastMin) / 1440)) : 0,
    learning_steps: step,
    reps,
    lapses,
    state,
  };
  if (lastMin) card.last_review = new Date(lastMin * MINUTE);
  return card;
}

// ts-fsrs Card -> CardArray. `born` = 1 adds the optional 9th element (§3.3).
export function toArray(card, born = false) {
  const due = card.due instanceof Date ? card.due.getTime() : new Date(card.due).getTime();
  const last = card.last_review ? new Date(card.last_review).getTime() : 0;
  const arr = [
    toMin(due), round4(card.stability), round4(card.difficulty), card.state,
    card.reps, card.lapses, card.learning_steps || 0, last ? lastToMin(last) : 0,
  ];
  if (born) arr.push(1);
  return arr;
}

// ---------- in-memory cache of the stored records ----------

let wordFilter = () => true;
let cache = null;

function freshCache() { return { cards: {}, skipped: {}, revkeys: null, revIndex: null, chunk: null }; }
function c() { if (!cache) cache = freshCache(); return cache; }

// Records of word ids that are not in the data are skipped (§3.8), as app v2 does for kb_srs.
export function setWordFilter(fn) { wordFilter = typeof fn === 'function' ? fn : () => true; cache = null; }

// Drop the cache so the next read comes from storage (Reset, migration, tests).
export function resetStoreCache() { cache = null; }

function readCardObject(lang) {
  const raw = S.get(KEYS.cards(lang), {});
  const out = {};
  let skipped = 0;
  for (const [id, value] of Object.entries(isPlainObject(raw) ? raw : {})) {
    const sep = id.lastIndexOf(':');
    const wordId = id.slice(0, sep), type = id.slice(sep + 1);
    const arr = sep > 0 && TYPES.includes(type) ? readCardArray(value) : null;
    if (!arr) skipped++;
    else if (wordFilter(wordId)) out[id] = arr;
  }
  c().skipped[lang] = skipped;
  return out;
}

// How many stored records of `lang` were skipped as unreadable when they were read (owner panel, §10).
export function skippedRecords(lang) { cardsOf(lang); return c().skipped[lang] || 0; }

// All valid records of one language: { "<wordId>:<type>": CardArray }. Do not mutate.
export function cardsOf(lang) {
  const store = c().cards;
  if (!store[lang]) store[lang] = readCardObject(lang);
  return store[lang];
}

export function getCard(key) {
  const k = parseKey(key);
  if (!k) return null;
  return cardsOf(k.lang)[`${k.wordId}:${k.type}`] || null;
}

// Writes one card record (the whole language object, §3.6). Returns whether storage accepted it.
export function putCard(key, arr) {
  const k = parseKey(key);
  if (!k || !isCardArray(arr)) throw new Error(`invalid card ${key}`);
  const obj = cardsOf(k.lang);
  obj[`${k.wordId}:${k.type}`] = arr;
  return S.set(KEYS.cards(k.lang), obj);
}

// Removes one card record (Stage 3.1 undo: a card that had no record before the grade). Returns whether storage accepted it.
export function deleteCard(key) {
  const k = parseKey(key);
  if (!k) return false;
  const obj = cardsOf(k.lang);
  if (!(`${k.wordId}:${k.type}` in obj)) return true;
  delete obj[`${k.wordId}:${k.type}`];
  return S.set(KEYS.cards(k.lang), obj);
}

// Writes many records of one language at once (migration). A bad record is left out, never an error (§3.8).
// Returns whether storage accepted it.
export function putCards(lang, entries) {
  const obj = cardsOf(lang);
  for (const [key, arr] of entries) {
    const k = parseKey(key);
    if (!k || k.lang !== lang || !isCardArray(arr)) continue;
    obj[`${k.wordId}:${k.type}`] = arr;
  }
  return S.set(KEYS.cards(lang), obj);
}

// ---------- review log (§3.4) ----------

export function monthOf(ms) {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
export function monthStart(ms) { const d = new Date(ms); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); }
export function chunkKey(month) { return `${KEYS.revlogPrefix}${month}`; }

function revkeys() {
  const store = c();
  if (!store.revkeys) {
    const raw = S.get(KEYS.revkeys, []);
    store.revkeys = Array.isArray(raw) ? raw.slice() : [];
    store.revIndex = new Map();
    store.revkeys.forEach((key, i) => { if (typeof key === 'string' && !store.revIndex.has(key)) store.revIndex.set(key, i); });
  }
  return store;
}

export function revkeyList() { return revkeys().revkeys.slice(); }

// Position of `key` in kb_revkeys, appending it when first logged. Positions never change.
export function keyIndex(key) {
  const store = revkeys();
  if (store.revIndex.has(key)) return store.revIndex.get(key);
  store.revkeys.push(key);
  const i = store.revkeys.length - 1;
  store.revIndex.set(key, i);
  S.set(KEYS.revkeys, store.revkeys);
  return i;
}

const oldEntry = (e) => Array.isArray(e) && e.length === 4 && e.every(isInt) && e[2] <= 4;

// D85: card keys remain interned in kb_revkeys. Grade 0 marks a v2 import.
const isEntry = e => oldEntry(e) || (Array.isArray(e) && e.length === 8 &&
  e.every(Number.isInteger) && e[2] >= 0 && e[2] <= 4 && e[7] >= 0 && e[7] <= 2);

export function revRow(id, index, grade, seconds, result = {}) {
  const duration = Math.round(Math.min(DURATION_CAP, Math.max(0, Number(seconds) || 0)) * 1000);
  return [id, index, grade, duration, result.ivl ?? 0, result.lastIvl ?? 0, result.ease ?? 0, result.type ?? 0];
}

export function convertRow(month, row, result, used) {
  const [offset, index, grade, seconds] = row;
  let id = row.length === 4 ? Date.parse(month + '-01T00:00:00Z') + offset * 1000 : offset;
  while (used.has(id)) id++;
  used.add(id);
  return row.length === 4 ? revRow(id, index, grade, seconds, result) : [id, ...row.slice(1)];
}

export function readChunk(month) {
  const raw = S.get(chunkKey(month), []);
  return Array.isArray(raw) ? raw.filter(isEntry) : [];
}

function chunkFor(month) {
  const store = c();
  if (!store.chunk || store.chunk.month !== month) store.chunk = { month, entries: readChunk(month) };
  return store.chunk;
}

export function logMonths() {
  return S.keys().map((key) => REVLOG_RE.exec(key)).filter(Boolean).map((m) => `${m[1]}-${m[2]}`).sort();
}

// Appends one log entry. Returns { month, entry } when written, null when dropped (counted in kb_srs_ui.logDropped).
export function appendLogEntry(key, grade, atMs, durationSec = 0, result) {
  const month = monthOf(atMs);
  const chunk = chunkFor(month);
  const used = new Set(chunk.entries.map(row => row[0]));
  let id = Math.floor(atMs);
  while (used.has(id)) id++;
  if (monthOf(id) !== month) {
    id = Math.floor(atMs);
    while (used.has(id)) id--;
  }
  const entry = revRow(id, keyIndex(key), grade, durationSec, result);
  chunk.entries.push(entry);
  let ok = S.set(chunkKey(month), chunk.entries);
  if (!ok) {
    guard(atMs);
    ok = S.set(chunkKey(month), chunk.entries);
  }
  if (!ok) {
    chunk.entries.pop();
    bumpUi('logDropped');
    return null;
  }
  guard(atMs);
  return { month, entry };
}

// Appends one log entry. Returns true when written, false when dropped.
export function appendLog(key, grade, atMs, durationSec = 0) { return appendLogEntry(key, grade, atMs, durationSec) !== null; }

// Removes the newest log entry of `month` that equals `entry` ([offset, keyIndex, grade, duration]); the month key goes
// when it is empty (Stage 3.1 undo, §4.4). Returns whether an entry was removed. The cached chunk stays right.
export function removeLogEntry(month, entry) {
  if (!REVLOG_RE.test(chunkKey(month)) || !Array.isArray(entry)) return false;
  const chunk = chunkFor(month);
  for (let i = chunk.entries.length - 1; i >= 0; i--) {
    const e = chunk.entries[i];
    if (e.length === entry.length && e.every((v, j) => v === entry[j])) {
      chunk.entries.splice(i, 1);
      if (chunk.entries.length) S.set(chunkKey(month), chunk.entries);
      else S.remove(chunkKey(month));
      return true;
    }
  }
  return false;
}

// Appends many entries of one month at once (migration). Same drop rule as appendLog.
export function appendLogBatch(items, atMs) {
  const month = monthOf(atMs);
  let id = Math.floor(atMs);
  const chunk = chunkFor(month);
  const before = chunk.entries.length;
  const used = new Set(chunk.entries.map(row => row[0]));
  for (const [key, grade] of items) {
    while (used.has(id)) id++;
    chunk.entries.push(revRow(id++, keyIndex(key), grade, 0));
  }
  let ok = S.set(chunkKey(month), chunk.entries);
  if (!ok) { guard(atMs); ok = S.set(chunkKey(month), chunk.entries); }
  if (!ok) {
    chunk.entries.length = before;
    bumpUi('logDropped', items.length);
    return false;
  }
  guard(atMs);
  return true;
}

export function readLog() {
  const months = {};
  for (const month of logMonths()) months[month] = readChunk(month);
  return { revkeys: revkeyList(), months, legacyFsrs: S.get(KEYS.legacyFsrs, null) };
}

// Time (ms) of the newest entry with grade >= 1 in the newest chunk that has one (§3.4); null if none.
export function lastStudied() {
  const months = logMonths().reverse();
  for (const month of months) {
    const entries = readChunk(month);
    for (let i = entries.length - 1; i >= 0; i--) {
      if (entries[i][2] >= 1) return entries[i].length === 8 ? entries[i][0] : Date.parse(`${month}-01T00:00:00Z`) + entries[i][0] * 1000;
    }
  }
  return null;
}

// ---------- storage guard (§3.7) ----------

export function kbSize() {
  return S.keys().filter((key) => key.startsWith('kb_')).reduce((sum, key) => sum + key.length + S.size(key), 0);
}

function protectedMonths(nowMs) {
  const d = new Date(nowMs);
  return new Set([monthOf(nowMs), monthOf(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1))]);
}

// Deletes the oldest log months (never the current or previous UTC month) while the size is above `target`.
function pruneLog(nowMs, target) {
  const keep = protectedMonths(nowMs);
  let size = kbSize();
  const deleted = [];
  for (const month of logMonths()) {
    if (size < target) break;
    if (keep.has(month)) continue;
    const key = chunkKey(month);
    size -= key.length + S.size(key);
    S.remove(key);
    deleted.push(month);
    if (cache && cache.chunk && cache.chunk.month === month) cache.chunk = null;
  }
  return deleted;
}

// Runs after each SRS write. Returns the deleted months.
export function guard(nowMs) {
  if (kbSize() <= GUARD_LIMIT) return [];
  return pruneLog(nowMs, GUARD_TARGET);
}

// ---------- kb_srs_ui (§3.2) ----------

export function getUi() {
  const raw = S.get(KEYS.ui, {});
  const obj = isPlainObject(raw) ? raw : {};
  return { hardNote: isInt(obj.hardNote) ? obj.hardNote : 0, logDropped: isInt(obj.logDropped) ? obj.logDropped : 0 };
}

export function bumpUi(field, by = 1) {
  const ui = getUi();
  ui[field] = (ui[field] || 0) + by;
  S.set(KEYS.ui, ui);
  return ui[field];
}
