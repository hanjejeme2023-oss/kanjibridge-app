// kb_srs_cfg (docs/STAGE3_SPEC.md §3.2): settings that survive Reset (except listening, D43).
import { S } from '../storage.js';
import { KEYS, LANGS } from './store.js';

export const NEW_PER_DAY_DEFAULT = 10;
export const NEW_PER_DAY_CHOICES = [0, 5, 10, 15, 20, 30];
export const RETENTION_DEFAULT = 0.9;
export const RETENTION_MIN = 0.7;
export const RETENTION_MAX = 0.99;

const isPlainObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const validRetention = (r) => typeof r === 'number' && Number.isFinite(r) && r >= RETENTION_MIN && r <= RETENTION_MAX;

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

// Reset (§9, D43): listening back to On for both languages; newPerDay and retention stay.
export function resetListening() {
  const cfg = raw();
  cfg.listening = { zh: true, vi: true };
  return write(cfg);
}

export function retention() {
  const r = raw().retention;
  return validRetention(r) ? r : RETENTION_DEFAULT;
}

export function setRetention(r) {
  if (!validRetention(r)) throw new Error('invalid retention');
  const cfg = raw();
  cfg.retention = r;
  return write(cfg);
}
