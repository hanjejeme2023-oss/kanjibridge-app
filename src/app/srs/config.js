// kb_srs_cfg (docs/STAGE3_SPEC.md §3.2): settings that survive Reset (except listening, D43).
import { S } from '../storage.js';
import { KEYS, LANGS } from './store.js';

export const NEW_PER_DAY_DEFAULT = 10;
export const NEW_PER_DAY_CHOICES = [0, 5, 10, 15, 20, 30];
import { DEFAULT_CONFIG, EASE_AGAIN, EASE_HARD, EASE_EASY, MIN_EASE } from '../../srs/sm2.js';
const isPlainObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
function raw() {
  const value = S.get(KEYS.cfg, {});
  return isPlainObject(value) ? value : {};
}

function write(cfg) { cfg.v = 1; return S.set(KEYS.cfg, cfg); }

export function newPerDay(mode, lang) {
  const n = raw().newPerDay?.[mode]?.[lang];
  return Number.isInteger(n) && n >= 0 ? n : NEW_PER_DAY_DEFAULT;
}

export function setNewPerDay(mode, lang, n) {
  if (!LANGS.includes(lang) || !Number.isInteger(n) || n < 0) throw new Error('invalid new-per-day value');
  const cfg = raw();
  if (!isPlainObject(cfg.newPerDay)) cfg.newPerDay = {};
  if (!isPlainObject(cfg.newPerDay[mode])) cfg.newPerDay[mode] = {};
  cfg.newPerDay[mode][lang] = n;
  return write(cfg);
}

// D43: a missing or non-boolean value means On.
export function listeningOn(lang) {
  const value = raw().listening?.[lang];
  return typeof value === 'boolean' ? value : true;
}

export function setListening(lang, on) {
  if (!LANGS.includes(lang)) throw new Error('invalid language');
  const cfg = raw();
  if (!isPlainObject(cfg.listening)) cfg.listening = {};
  cfg.listening[lang] = !!on;
  return write(cfg);
}

// Reset (§9, D43): listening back to On for both languages; newPerDay and deck options stay.
export function resetListening() {
  const cfg = raw();
  cfg.listening = { zh: true, vi: true };
  return write(cfg);
}

export const defaults = { ...DEFAULT_CONFIG, EASE_AGAIN, EASE_HARD, EASE_EASY, MIN_EASE,
  reviewLimit: 200, dayStart: 4 };

export function validDeck(o) {
  return isPlainObject(o) && Object.entries(defaults).every(([key,value]) => {
    const n = o[key];
    if (Array.isArray(value)) return Array.isArray(n) && n.length > 0 && n.length < 1000 &&
      n.every(m => Number.isFinite(m) && m >= 1/60 && m <= 52560000);
    if (key === 'fuzz') return n === true;
    if (key === 'dayStart') return Number.isInteger(n) && n >= 0 && n <= 23;
    if (!Number.isFinite(n) || Math.abs(n) > 36500) return false;
    if (key === 'newInterval') return n >= 0 && n <= 100;
    if (key === 'EASE_AGAIN' || key === 'EASE_HARD') return n < 0;
    if (['EASE_EASY','startingEase','MIN_EASE','intervalModifier','easyBonus','hardInterval'].includes(key)) return n > 0;
    return Number.isInteger(n) && n > 0;
  }) && o.startingEase >= o.MIN_EASE && o.minimumInterval <= o.maximumInterval;
}

export function deck() {
  const o = raw().deck;
  return validDeck(o) ? o : defaults;
}

export function saveDeck(o, limits = {}) {
  if (!validDeck(o) || !Object.values(limits).every(n => Number.isSafeInteger(n) && n >= 0)) return false;
  const cfg = raw();
  cfg.deck = o;
  const perDay = isPlainObject(cfg.newPerDay) ? cfg.newPerDay : {};
  cfg.newPerDay = { ...perDay, main: { ...perDay.main, ...limits } };
  return write(cfg);
}
