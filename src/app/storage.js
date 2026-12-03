export const S = {
  get(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch {
      return fallback;
    }
  },
  // Returns true when the value was stored. Callers from app v2 ignore the result.
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      // Storage can be unavailable; app v2 silently keeps running.
      return false;
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      // As set(): unavailable storage is ignored.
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
