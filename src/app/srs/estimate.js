// The minutes estimate (docs/STAGE3_SPEC.md §6.8, D44). Pure: no DOM access.
import { listeningOn } from './config.js';
import { ctx } from './context.js';
import { logMonths, readChunk, revkeyList } from './store.js';
import { dayKey } from './day.js';

export const ESTIMATE = Object.freeze({
  SEC_REVIEW_READING: 10,
  SEC_REVIEW_LISTEN: 6,
  SEC_REVIEW_FF: 8,
  SEC_STEP: 8,
  STEPS_PER_NEW: 3,
  REVIEWS_PER_NEW: 7,
  LISTEN_PER_NEW: 7,
});

const DAY = 86400000;
const ms = (now) => (now instanceof Date ? now.getTime() : Number(now));

// LISTEN_PER_NEW, or 0 when the language has no voice or its listening setting is Off (D43).
export function listenPerNew(lang) { return listeningOn(lang) && ctx.hasVoice(lang) ? ESTIMATE.LISTEN_PER_NEW : 0; }

const ffCache = new Map();
export function clearEstimateCache() { ffCache.clear(); }

// False-friend cards of `lang` first graded in the last 7 days (from the review log). Cached per study day.
export function ffFirstGraded(lang, now) {
  const t = ms(now);
  const keys = revkeyList();
  const cacheKey = `${dayKey(t)}|${keys.length}`;
  const hit = ffCache.get(lang);
  if (hit && hit.key === cacheKey) return hit.value;
  const suffix = `:${lang}:f`;
  const wanted = new Set();
  keys.forEach((key, i) => { if (typeof key === 'string' && key.endsWith(suffix)) wanted.add(i); });
  const first = new Map();
  if (wanted.size) {
    for (const month of logMonths()) {
      const base = Date.parse(`${month}-01T00:00:00Z`);
      for (const [offset, index, grade] of readChunk(month)) {
        if (grade >= 1 && wanted.has(index) && !first.has(index)) first.set(index, offset > 1e10 ? offset : base + offset * 1000);
      }
    }
  }
  let value = 0;
  for (const at of first.values()) if (at > t - 7 * DAY && at < t + 1000) value++;
  ffCache.set(lang, { key: cacheKey, value });
  return value;
}

// "About {m} min a day" for one language: rounded to the nearest 5, at least 5.
export function estimateDay(lang, newPerDay, { now, ffPerDay } = {}) {
  const e = ESTIMATE;
  const ff = ffPerDay ?? ffFirstGraded(lang, now) / 7;
  const sec = newPerDay * (e.STEPS_PER_NEW * e.SEC_STEP + e.REVIEWS_PER_NEW * e.SEC_REVIEW_READING + listenPerNew(lang) * e.SEC_REVIEW_LISTEN)
    + ff * (e.STEPS_PER_NEW * e.SEC_STEP + e.REVIEWS_PER_NEW * e.SEC_REVIEW_FF);
  return Math.max(5, Math.round(sec / 60 / 5) * 5);
}

// "{n} left · about {m} min" for today's queue items (any languages): rounded up, at least 1.
export function estimateToday(items) {
  const e = ESTIMATE;
  let sec = 0;
  for (const item of items) {
    if (item.kind === 'new') sec += e.STEPS_PER_NEW * e.SEC_STEP;
    else if (item.kind === 'learning') sec += e.SEC_STEP;
    else if (item.type === 'l') sec += e.SEC_REVIEW_LISTEN;
    else if (item.type === 'f') sec += e.SEC_REVIEW_FF;
    else sec += e.SEC_REVIEW_READING;
  }
  return Math.max(1, Math.ceil(sec / 60));
}
