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
  undo: 'kb_srs_undo', version: 'kb_sm2_version',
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

export const toMin = (ms) => Math.round(ms / MINUTE);
export const lastToMin = (ms) => Math.floor(ms / MINUTE);

export function isCardArray(value) {
  if (!Array.isArray(value) || (value.length !== 8 && value.length !== 9 && value.length !== 10)) return false;
  const [dueMin, s, d, st, reps, lapses, step, lastMin, born] = value;
  return isNum(dueMin) && dueMin >= 0 && isNum(s) && s >= 0 && isNum(d) && d >= 0
    && Number.isInteger(st) && st >= 0 && st <= 3
    && isInt(reps) && isInt(lapses) && isInt(step) && isNum(lastMin) && lastMin >= 0
    && (value.length === 8 || (value.length === 9 ? born === 1 : [0,1].includes(born) && value[9] === 1));
}

const MAX_MIN = Date.UTC(2200, 0, 1) / MINUTE;
const clampTo = (value, min, max) => Math.min(max, Math.max(min, value));
const whole = (value, max) => clampTo(Math.floor(value), 0, max);

export function readCardArray(value) {
  if (!Array.isArray(value) || (value.length !== 8 && value.length !== 9 && value.length !== 10)) return null;
  if (!value.slice(0, 8).every(isNum) || !Number.isInteger(value[3]) || value[3] < 0 || value[3] > 3) return null;
  const [dueMin, s, d, state, reps, lapses, step, lastMin, born] = value;
  const minute = (v) => (v > MAX_MIN ? 0 : Math.max(0,v));
  const arr = [
    minute(dueMin), clampTo(s, state >= 2 ? 1 : 0, 36500), state >= 2 && d <= 0 ? 2500 : clampTo(d, 0, 1e9), state,
    whole(reps, 1e6), whole(lapses, 1e6), whole(step, 999), minute(lastMin),
  ];
  if (born === 1 || value[9] === 1) arr.push(Number(born === 1));
  if (value[9] === 1) arr.push(1);
  return arr.length === value.length && arr.every((v, i) => v === value[i]) ? value : arr;
}

// Fractional minutes preserve ms. Interval in days, ease in permille.
export function fromArray([due,ivl,ease,state,reps,lapses,left,last,born,leech]) {
  return { due: Math.round(due*MINUTE), ivl, ease, state, reps, lapses, left, last: Math.round(last*MINUTE),
    ...(born ? {born} : {}), ...(leech ? {leech} : {}) };
}

export function toArray(c, born = c.born) {
  const a = [c.due/MINUTE,c.ivl,c.ease,c.state,c.reps,c.lapses,c.left,c.last/MINUTE];
  if (born || c.leech) a.push(Number(!!born));
  if (c.leech) a.push(1);
  return a;
}

// ---------- in-memory cache of the stored records ----------

let wordFilter = () => true;
let cache = null;

function freshCache() { return { cards: {}, skipped: {}, kept: {}, revkeys: null, revIndex: null, chunk: null, raw: new Map() }; }
function c() { if (!cache) cache = freshCache(); return cache; }

// Records of word ids that are not in the data are skipped (§3.8), as app v2 does for kb_srs.
export function setWordFilter(fn) { wordFilter = typeof fn === 'function' ? fn : () => true; cache = null; }

// Drop the cache so the next read comes from storage (Reset, migration, tests).
export function resetStoreCache() { cache = null; }

// Reads and writes of a cached key remember the stored text, so a write by another tab is noticed (D121).
function load(key, fallback) { c().raw.set(key, S.raw(key)); return S.get(key, fallback); }
function store(key, value, options) {
  const ok = S.set(key, value, options);
  if (ok) c().raw.set(key, S.raw(key));
  return ok;
}

// Drops the cache when another tab has written one of the cached keys. A write that storage refused leaves the stored
// text unchanged, so what is only in memory is kept and goes out with the next accepted write.
export function refreshStore() {
  if (cache && [...cache.raw].some(([key, text]) => S.raw(key) !== text)) cache = null;
}

function readCardObject(lang) {
  const raw = load(KEYS.cards(lang), {});
  const out = {}, kept = {};
  let skipped = 0;
  for (const [id, value] of Object.entries(isPlainObject(raw) ? raw : {})) {
    const sep = id.lastIndexOf(':');
    const wordId = id.slice(0, sep), type = id.slice(sep + 1);
    const arr = sep > 0 && TYPES.includes(type) ? readCardArray(value) : null;
    if (!arr) skipped++;
    if (arr && wordFilter(wordId)) out[id] = arr;
    else kept[id] = value; // not used, but written back as it was: skipping is not deleting
  }
  c().kept[lang] = kept;
  c().skipped[lang] = skipped;
  return out;
}

// How many stored records of `lang` were skipped as unreadable when they were read (owner panel, §10).
export function skippedRecords(lang) { cardsOf(lang); return c().skipped[lang] || 0; }

// All valid records of one language: { "<wordId>:<type>": CardArray }. Do not mutate.
export function cardsOf(lang) {
  const mem = c().cards;
  if (!mem[lang]) mem[lang] = readCardObject(lang);
  return mem[lang];
}

export function getCard(key) {
  const k = parseKey(key);
  if (!k) return null;
  return cardsOf(k.lang)[`${k.wordId}:${k.type}`] || null;
}

const writeCards = (lang, obj) => store(KEYS.cards(lang), { ...c().kept[lang], ...obj });

// Writes one card record (the whole language object, §3.6). Returns whether storage accepted it.
export function putCard(key, arr) {
  const k = parseKey(key);
  if (!k || !isCardArray(arr)) throw new Error(`invalid card ${key}`);
  refreshStore();
  const obj = cardsOf(k.lang);
  obj[`${k.wordId}:${k.type}`] = arr;
  return writeCards(k.lang, obj);
}

// Removes one card record (Stage 3.1 undo: a card that had no record before the grade). Returns whether storage accepted it.
export function deleteCard(key) {
  const k = parseKey(key);
  if (!k) return false;
  refreshStore();
  const obj = cardsOf(k.lang);
  if (!(`${k.wordId}:${k.type}` in obj)) return true;
  delete obj[`${k.wordId}:${k.type}`];
  return writeCards(k.lang, obj);
}

// Writes many records of one language at once (migration). A bad record is left out, never an error (§3.8).
// Returns whether storage accepted it.
export function putCards(lang, entries) {
  refreshStore();
  const obj = cardsOf(lang);
  for (const [key, arr] of entries) {
    const k = parseKey(key);
    if (!k || k.lang !== lang || !isCardArray(arr)) continue;
    obj[`${k.wordId}:${k.type}`] = arr;
  }
  return writeCards(lang, obj);
}

// ---------- review log (§3.4) ----------

export function monthOf(ms) {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
export function monthStart(ms) { const d = new Date(ms); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); }
export function chunkKey(month) { return `${KEYS.revlogPrefix}${month}`; }

function revkeys() {
  const mem = c();
  if (!mem.revkeys) {
    const raw = load(KEYS.revkeys, []);
    mem.revkeys = Array.isArray(raw) ? raw.slice() : [];
    mem.revIndex = new Map();
    mem.revkeys.forEach((key, i) => { if (typeof key === 'string' && !mem.revIndex.has(key)) mem.revIndex.set(key, i); });
  }
  return mem;
}

const storeKeys = (keys) => store(KEYS.revkeys, keys);

export function revkeyList() { return revkeys().revkeys.slice(); }

// Position of `key` in kb_revkeys, appending it when first logged. Positions never change.
export function keyIndex(key) {
  const mem = revkeys();
  if (mem.revIndex.has(key)) return mem.revIndex.get(key);
  mem.revkeys.push(key);
  const i = mem.revkeys.length - 1;
  mem.revIndex.set(key, i);
  storeKeys(mem.revkeys);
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

export function readChunk(month) {
  const raw = S.get(chunkKey(month), []);
  return Array.isArray(raw) ? raw.filter(isEntry) : [];
}

function chunkFor(month) {
  const mem = c();
  if (!mem.chunk || mem.chunk.month !== month) {
    mem.chunk = { month, entries: readChunk(month) };
    mem.raw.set(chunkKey(month), S.raw(chunkKey(month)));
  }
  return mem.chunk;
}

export function logMonths() {
  return S.keys().map((key) => REVLOG_RE.exec(key)).filter(Boolean).map((m) => `${m[1]}-${m[2]}`).sort();
}

// Appends one log entry. Returns { month, entry } when written, null when dropped (counted in kb_srs_ui.logDropped).
export function appendLogEntry(key, grade, atMs, durationSec = 0, result) {
  refreshStore();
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
  // The log names cards by their place in kb_revkeys, so it is never stored before that list.
  const save = () => store(chunkKey(month), chunk.entries, { after: KEYS.revkeys });
  let ok = save();
  if (!ok) {
    guard(atMs);
    ok = save();
  }
  if (!ok && chunkKey(month) in S.unsaved()) return { month, entry }; // kept, and written again later (D125)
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

// Removes the newest log entry of `month` that equals `entry` (the full D85 row); the month key goes
// when it is empty (Stage 3.1 undo, §4.4). Returns whether an entry was removed. The cached chunk stays right.
export function removeLogEntry(month, entry) {
  if (!REVLOG_RE.test(chunkKey(month)) || !Array.isArray(entry)) return false;
  refreshStore();
  const chunk = chunkFor(month);
  for (let i = chunk.entries.length - 1; i >= 0; i--) {
    const e = chunk.entries[i];
    if (e.length === entry.length && e.every((v, j) => v === entry[j])) {
      chunk.entries.splice(i, 1);
      if (chunk.entries.length) store(chunkKey(month), chunk.entries);
      else { S.remove(chunkKey(month)); c().raw.set(chunkKey(month), S.raw(chunkKey(month))); }
      return true;
    }
  }
  return false;
}

// Appends many entries of one month at once (migration). Same drop rule as appendLog.
export function appendLogBatch(items, atMs) {
  refreshStore();
  const month = monthOf(atMs);
  const chunk = chunkFor(month);
  const before = chunk.entries.length;
  const used = new Set(chunk.entries.map(row => row[0]));
  // At UTC month end allocate backwards so IDs cannot spill into the next chunk.
  const direction = monthOf(atMs + items.length + before) === month ? 1 : -1;
  let id = Math.floor(atMs);
  for (const [key, grade] of items) {
    while (used.has(id)) id += direction;
    chunk.entries.push(revRow(id, keyIndex(key), grade, 0));
    id += direction;
  }
  let ok = store(chunkKey(month), chunk.entries);
  if (!ok) { guard(atMs); ok = store(chunkKey(month), chunk.entries); }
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
  return { revkeys: revkeyList(), months };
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
  // Device-only archive/recovery snapshots have separate verified quota handling. Their size must
  // not make the live-log guard repeatedly prune unrelated SM-2 history.
  return S.keys().filter((key) => key.startsWith('kb_') && !['kb_archive_fsrs','kb_backup_recovery'].includes(key))
    .reduce((sum, key) => sum + key.length + S.size(key), 0);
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
    const bytes = key.length + S.size(key);
    if (!S.remove(key, { prune: true })) continue;
    size -= bytes;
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
