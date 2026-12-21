// A successful local write is observable; remote application is explicitly silent.
const listeners = new Set(), pruneGuards = new Set();
let silent = 0;
const notify = (key, options) => { if (!silent) for (const fn of listeners) {
  try { fn(key, options); } catch { /* The local write must remain usable. */ }
} };
export const S = {
  signal(options) { notify(null, options); },
  protectPruning(fn) { pruneGuards.add(fn); return () => pruneGuards.delete(fn); },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  silence(fn) { silent++; try { return fn(); } finally { silent--; } },
  get(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch {
      return fallback;
    }
  },
  // Returns true when the value was stored. Callers from app v2 ignore the result.
  set(key, value, options = {}) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      notify(key, options);
      return true;
    } catch {
      // Storage can be unavailable; app v2 silently keeps running.
      return false;
    }
  },
  remove(key, options = {}) {
    try {
      if (options.prune && [...pruneGuards].some(fn => !fn(key))) return false;
      localStorage.removeItem(key);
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
      return out.filter((key) => key !== null);
    } catch {
      return [];
    }
  },
  // Raw stored text length (0 when absent or unavailable).
  size(key) {
    try {
      const value = localStorage.getItem(key);
      return value === null ? 0 : value.length;
    } catch {
      return 0;
    }
  },
};
