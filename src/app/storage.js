// A successful local write is observable; remote application is explicitly silent.
const listeners = new Set(), pruneGuards = new Set();
let silent = 0, strict = 0;
// D99: every whole-record replacement writes a new epoch. A tab that loaded an
// older one holds stale memory, so it may not write anything until it reloads.
export const EPOCH_KEY = 'kb_records_epoch';
let watched = false, seen = null, onStale = null;
// While S.stage runs, writes go here instead of the disk.
let staged = null;
// D125: study records that storage refused, as key -> { text, base, after }. Reads in this tab see them, so the learner can go
// on and nothing piles up on old data; they are written again after the next accepted write, or by S.saveAgain().
// `base` is the stored text at the refusal: once another tab has written the key, its text wins.
const RECORD_KEY = /^kb_(fsrs_(zh|vi)|revlog_\d{4}-\d{2}|revkeys|srs_day|srs_known|custom|unknown|read|rules|ruletest|glyph|glyphquiz|ffcard)$/;
const unsaved = new Map();
let keeping = false, onUnsaved = null, known = 0;
const tellUnsaved = () => { if (unsaved.size !== known) { known = unsaved.size; onUnsaved?.(known); } };
function held(key) {
  const row = unsaved.get(key);
  if (row && localStorage.getItem(key) !== row.base) { unsaved.delete(key); return null; }
  return row ?? null;
}
const read = key => staged?.has(key) ? staged.get(key) : held(key)?.text ?? localStorage.getItem(key);
const write = (key, value) => {
  if (staged) staged.set(key, value);
  else if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, value);
};
const epoch = () => localStorage.getItem(EPOCH_KEY);
const notify = (key, options) => { if (!silent) for (const fn of listeners) {
  try { fn(key, options); } catch { /* The local write must remain usable. */ }
} };
export const S = {
  watchEpoch(fn = null) { onStale = fn; try { seen = epoch(); watched = true; } catch { watched = false; } },
  // Starts keeping refused records (the app, once its records are ready). `fn` gets the number of refused keys.
  keepUnsaved(fn = null) { keeping = true; onUnsaved = fn; known = 0; tellUnsaved(); },
  // The refused records as { key: text }.
  unsaved() { try { return Object.fromEntries([...unsaved.keys()].filter(held).map(key => [key, unsaved.get(key).text])); } catch { return {}; } },
  // Writes the refused records again, in their order. Returns whether all are stored now.
  saveAgain() {
    if (S.stale()) return false;
    for (const [key] of [...unsaved]) {
      try {
        const row = held(key);
        if (!row || unsaved.has(row.after)) continue;
        localStorage.setItem(key, row.text);
        unsaved.delete(key);
        notify(key, {});
      } catch { /* still refused */ }
    }
    tellUnsaved();
    return unsaved.size === 0;
  },
  stale() {
    if (!watched) return false;
    try { if (epoch() === seen) return false; } catch { return false; }
    unsaved.clear(); tellUnsaved(); // they belong to the replaced records
    onStale?.();
    return true;
  },
  signal(options) { notify(null, options); },
  // Runs `fn` synchronously: reads see its writes and listeners are told as usual,
  // but nothing reaches the disk. Returns the writes as [key, raw text or null].
  stage(fn) {
    staged = new Map();
    try { fn(); return [...staged]; } finally { staged = null; }
  },
  protectPruning(fn) { pruneGuards.add(fn); return () => pruneGuards.delete(fn); },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  // Refused writes of `fn` are not kept: the caller takes the whole change back.
  strict(fn) { strict++; try { return fn(); } finally { strict--; } },
  silence(fn) { silent++; try { return fn(); } finally { silent--; } },
  // Strict raw snapshot: migration must distinguish unreadable storage from empty storage.
  snapshot(skipValues = []) {
    const out = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key !== null) out[key] = skipValues.includes(key) ? null : localStorage.getItem(key);
    }
    return out;
  },
  // Ordered, verified writes. The archive is the first entry, before any reset.
  // Keep exact raw text for rollback (including malformed JSON).
  transact(entries) {
    if (S.stale()) return false;
    const before = new Map();
    try {
      for (const [key, value] of entries) {
        before.set(key, localStorage.getItem(key));
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
        if (localStorage.getItem(key) !== value) throw new Error('storage verification failed');
      }
      if (watched) seen = epoch();
      for (const [key] of entries) unsaved.delete(key);
      tellUnsaved();
      return true;
    } catch {
      // Restore deletions before removing the archive. If storage itself stops
      // accepting rollback, keep the verified archive as the recovery copy.
      for (const [key, value] of [...before].reverse()) {
        try {
          if (localStorage.getItem(key) === value) continue;
          if (value === null) localStorage.removeItem(key);
          else localStorage.setItem(key, value);
          if (localStorage.getItem(key) !== value) return false;
        } catch { return false; }
      }
      return false;
    }
  },
  get(key, fallback) {
    try {
      const value = read(key);
      return value ? JSON.parse(value) : fallback;
    } catch {
      return fallback;
    }
  },
  // The stored text itself (null when absent or unavailable), to notice a change made by another tab.
  raw(key) { try { return read(key); } catch { return null; } },
  // Returns true when the value was stored. Callers from app v2 ignore the result.
  // options.after: a key that must be stored first.
  set(key, value, options = {}) {
    if (S.stale()) return false;
    const text = JSON.stringify(value);
    try {
      if (!staged && unsaved.has(options.after)) throw new Error('an earlier record is not stored yet');
      write(key, text);
    } catch {
      // Storage can be full or unavailable; the app keeps running.
      if (keeping && !staged && !silent && !strict && RECORD_KEY.test(key)) {
        try { unsaved.set(key, { text, base: localStorage.getItem(key), after: options.after }); } catch { /* unreadable too */ }
        tellUnsaved();
      }
      return false;
    }
    if (!staged) unsaved.delete(key);
    notify(key, options);
    if (!staged && !silent && unsaved.size) S.saveAgain(); else tellUnsaved();
    return true;
  },
  remove(key, options = {}) {
    if (S.stale()) return false;
    try {
      if (options.prune && [...pruneGuards].some(fn => !fn(key))) return false;
      write(key, null);
      if (!staged) { unsaved.delete(key); tellUnsaved(); }
      notify(key, options);
      return true;
    } catch {
      // As set(): unavailable storage is ignored.
      return false;
    }
  },
  // Every stored key name (empty when storage is unavailable).
  keys() {
    try {
      const out = [];
      for (let i = 0; i < localStorage.length; i++) out.push(localStorage.key(i));
      const stored = [...new Set([...out.filter((key) => key !== null), ...[...unsaved.keys()].filter(held)])];
      return staged ? [...new Set([...stored, ...staged.keys()])].filter((key) => read(key) !== null) : stored;
    } catch {
      return [];
    }
  },
  // Raw stored text length (0 when absent or unavailable).
  size(key) {
    try {
      const value = read(key);
      return value === null ? 0 : value.length;
    } catch {
      return 0;
    }
  },
};
