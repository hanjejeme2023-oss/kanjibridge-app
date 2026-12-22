// Shared setup for the SRS unit tests: fake storage, a word list, and helpers to seed card records.
import { installStorage } from './fake-storage.js';
import { putCard, resetStoreCache, setWordFilter } from '../../../src/app/srs/store.js';
import { configure } from '../../../src/app/srs/context.js';
import { clearEstimateCache } from '../../../src/app/srs/estimate.js';

export const DAY = 86400000;
export const MIN = 60000;

// Local wall-clock time (the test file sets process.env.TZ).
export const at = (y, m, d, h, min = 0) => new Date(y, m - 1, d, h, min, 0, 0).getTime();

export const wid = (i) => `w${String(i).padStart(4, '0')}`;

// Fresh storage and a deck of `words` ids that have both readings unless listed in `only`.
export function setup({ words = 300, only = {}, voice = true } = {}) {
  const storage = installStorage();
  setWordFilter(null);
  resetStoreCache();
  clearEstimateCache();
  const ids = Array.from({ length: words }, (_, i) => wid(i + 1));
  const set = new Set(ids);
  const voices = typeof voice === 'object' ? voice : { zh: voice, vi: voice };
  const custom = [];
  configure({
    order: { zh: ids.filter((id) => only[id] !== 'vi'), vi: ids.filter((id) => only[id] !== 'zh') },
    has: (id, lang) => (set.has(id) || custom.includes(id)) && (!only[id] || only[id] === lang),
    custom: () => custom,
    hasVoice: (lang) => voices[lang],
  });
  return { storage, ids, custom, voices };
}

// Stores a card record: Review state by default, last reviewed `last` (ms), due `due` (ms).
export function seed(key, { due, last, ivl = 10, ease = 2500, state = 2, reps = 3, lapses = 0, step = 0, born = false }) {
  const arr = [Math.round(due / MIN), ivl, ease, state, reps, lapses, step, last ? Math.round(last / MIN) : 0];
  if (born) arr.push(1);
  putCard(key, arr);
  return arr;
}
