// Migration from app v2's kb_srs (docs/STAGE3_SPEC.md §8, D41). Runs once; kb_srs and kb_newtoday stay as they are.
import { S } from '../storage.js';
import { appendLogBatch, getCard, KEYS, lastToMin, putCards, resetStoreCache, toMin } from './store.js';
import { ctx } from './context.js';
import { getDay, saveDay } from './today.js';

export const V2_IV = [0, 1, 3, 7, 14, 30]; // app v2 box intervals, days
export const MIGRATED_D = 5; // neutral difficulty (§8)
export const BOX0_S = 0.212; // w[0]
export const BOX0_D = 6.4133; // initial D of Again: w[4] − e^0 + 1

const DAY = 86400000, HOUR = 3600000, MINUTE = 60000;
const isPlainObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const ms = (now) => (now instanceof Date ? now.getTime() : Number(now));

// A number, also when it was stored as text; NaN for anything else.
const toNumber = (v) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN);
const boxOf = (v) => { const b = isPlainObject(v) ? toNumber(v.box) : NaN; return Number.isInteger(b) && b >= 0 && b <= 5 ? b : null; };
const validEntry = (v) => boxOf(v) !== null;

// A date app v2 can have stored: after the app existed and at most its longest interval (30 days) ahead.
// Anything else (0 = "Again" on the last card, negative, text, far future …) means now (§8).
const FIRST_DUE = Date.UTC(2020, 0, 1), MAX_AHEAD = 31 * DAY;
function dueOf(entry, t) {
  const due = toNumber(entry.due);
  return due >= FIRST_DUE && due <= t + MAX_AHEAD ? due : t;
}

// How many records kb_srs has and how many the migration skips as unreadable (owner panel, §10).
export function inspectV2(kbSrs) {
  const values = isPlainObject(kbSrs) ? Object.values(kbSrs) : [];
  return { total: values.length, skipped: values.filter((v) => !validEntry(v)).length };
}

// The languages kb_target selects (§8): vi, zh, or both. Anything else is app v2's default, vi.
export function targetLangs(kbTarget) {
  if (kbTarget === 'zh') return ['zh'];
  if (kbTarget === 'both') return ['zh', 'vi'];
  return ['vi'];
}

// app v2's localDay(): the local calendar date.
function calendarDay(t) {
  const d = new Date(t), p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// One v2 record -> CardArray (§8 table).
export function boxToCard(entry, now) {
  const t = ms(now);
  const due = dueOf(entry, t);
  const b = boxOf(entry);
  if (b === 0) return [toMin(due), BOX0_S, BOX0_D, 3, 1, 0, 0, lastToMin(due - MINUTE)];
  return [toMin(due), V2_IV[b], MIGRATED_D, 2, b, 0, 0, lastToMin(due - (V2_IV[b] * DAY - HOUR))];
}

// Pure: what the migration writes. Returns null when there is nothing to migrate.
export function migrateV2(kbSrs, kbTarget, kbNewtoday, now) {
  if (!isPlainObject(kbSrs)) return null;
  const entries = Object.entries(kbSrs).filter(([, v]) => validEntry(v));
  if (!entries.length) return null;
  const t = ms(now);
  const langs = targetLangs(kbTarget);
  const cards = { zh: [], vi: [] };
  const log = [];
  for (const [wordId, entry] of entries) {
    for (const lang of langs) {
      if (!ctx.has(wordId, lang)) continue;
      const key = `${wordId}:${lang}:r`;
      cards[lang].push([key, boxToCard(entry, t)]);
      log.push([key, 0]);
    }
  }
  const today = isPlainObject(kbNewtoday) && kbNewtoday.date === calendarDay(t) && Array.isArray(kbNewtoday.ids)
    ? [...new Set(kbNewtoday.ids.filter((id) => typeof id === 'string'))] : [];
  const newToday = {};
  for (const lang of langs) newToday[lang] = today.filter((id) => ctx.has(id, lang));
  return { cards, log, newToday, meta: { v: 1, migratedFrom: 'kb_srs', at: Math.floor(t / 1000) } };
}

// What stopped the last migration attempt ('' = nothing); shown in the owner panel only.
export let migrationError = '';

// Runs the migration once at start (§8): only when kb_srs_meta is absent and kb_srs has a valid entry.
// It never throws: a failed attempt leaves kb_srs as it is and is repeated at the next start.
export function runMigration(now) {
  migrationError = '';
  try {
    return migrate(now);
  } catch (error) {
    migrationError = String(error);
    return false;
  }
}

function migrate(now) {
  if (S.get(KEYS.meta, null) !== null) return false;
  const plan = migrateV2(S.get('kb_srs', null), S.get('kb_target', 'vi'), S.get('kb_newtoday', null), now);
  if (!plan) return false;
  resetStoreCache();
  // A card that already has a record is never overwritten (an earlier attempt could not write kb_srs_meta).
  const isFresh = ([key]) => !getCard(key);
  const log = plan.log.filter(isFresh);
  for (const lang of ['zh', 'vi']) {
    const cards = plan.cards[lang].filter(isFresh);
    if (cards.length) putCards(lang, cards);
  }
  if (log.length) appendLogBatch(log, ms(now));
  const day = getDay(now);
  for (const [lang, ids] of Object.entries(plan.newToday)) {
    for (const id of ids) if (!day[lang].new.includes(id)) day[lang].new.push(id);
  }
  saveDay(day);
  S.set(KEYS.meta, plan.meta);
  return true;
}
