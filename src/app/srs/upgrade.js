// D86. Keep the original language keys for existing backups. The version is
// committed last so an interrupted conversion can replay from the same copy.
import { S } from '../storage.js';
import { createScheduler, BIRTH_INTERVAL, newCard } from '../../srs/sm2.js';
import { KEYS, LANGS, chunkKey, convertRow, logMonths, parseKey, readCardArray, resetStoreCache, MINUTE } from './store.js';
import { listeningOn } from './config.js';
import { nextDayStart } from './day.js';

export function upgrade(options = {}) {
  if (S.get(KEYS.version, 0) === 1) return true;
  const legacy = S.get(KEYS.legacyFsrs, null) ?? Object.fromEntries(
    LANGS.map(lang => [lang, S.get(KEYS.cards(lang), null)]));
  const months = logMonths();
  if (!months.length && !LANGS.some(lang => legacy[lang]) && !S.size(KEYS.undo)) return S.set(KEYS.version, 1);
  if (!S.set(KEYS.legacyFsrs, legacy)) return false;

  const { answerCard } = createScheduler(options);
  const keys = S.get(KEYS.revkeys, []);
  const cards = new Map(), used = new Set(), births = new Map();
  const chunks = [];
  for (const month of months) {
    const rows = S.get(chunkKey(month), null);
    if (!Array.isArray(rows)) continue;
    const converted = rows.map(row => Array.isArray(row) && [4,8].includes(row.length) &&
      row.every(Number.isInteger) ? convertRow(month, row, {}, used) : row);
    chunks.push([month, converted]);
    for (const row of converted.filter(r => Array.isArray(r) && r.length === 8 && r.every(Number.isInteger)).sort((a,b) => a[0]-b[0])) {
      const [at,index,rating] = row, key = keys?.[index], k = parseKey(key);
      if (!k || rating < 1 || rating > 4) continue;
      const { card, entry } = answerCard(cards.get(key), key, rating, at);
      cards.set(key, card);
      row.splice(4, 4, entry.ivl, entry.lastIvl, entry.ease, entry.type);
      if (k.type === 'r' && card.ivl >= BIRTH_INTERVAL && !births.has(key) && listeningOn(k.lang))
        births.set(key, nextDayStart(at));
    }
  }
  const out = {};
  for (const lang of LANGS) {
    out[lang] = { ...legacy[lang] };
    for (const [id, value] of Object.entries(out[lang])) {
      const old = readCardArray(value);
      if (!old) continue;
      const [word,type] = id.split(':');
      const key = `${word}:${lang}:${type}`;
      // No surviving grades (pruned logs or v2 import): keep due and counts,
      // infer the interval from dates and start with the deck's initial ease.
      if (!cards.has(key)) {
        const [due,, ,state,reps,lapses,step,last] = old;
        const ivl = state >= 2 ? Math.max(1, Math.min(36500, Math.round((due-last)/1440))) : 0;
        cards.set(key, { due: due*MINUTE, last: last*MINUTE, state, reps, lapses, ivl,
          left: state === 1 ? Math.max(1, 2-step) : state === 3 ? 1 : 0,
          ease: ivl ? Math.round((options.startingEase ?? 2.5)*1000) : 0 });
      }
      if (old[8]) cards.get(key).born = 1;
    }
  }
  for (const [key,due] of births) {
    const listen = key.slice(0,-1)+'l';
    if (!cards.get(key).born && !cards.has(listen)) cards.set(listen,newCard(due));
    cards.get(key).born = 1;
  }
  for (const [key,card] of cards) {
    const {lang,wordId,type} = parseKey(key);
    out[lang][wordId+':'+type] = pack(card);
  }
  for (const [month,rows] of chunks) if (!S.set(chunkKey(month),rows)) return false;
  for (const lang of LANGS) if (Object.keys(out[lang]).length && !S.set(KEYS.cards(lang),out[lang])) return false;
  resetStoreCache();
  S.remove(KEYS.undo);
  return S.set(KEYS.version,1);
}

export function pack(c) {
  const a = [c.due/MINUTE,c.ivl,c.ease,c.state,c.reps,c.lapses,c.left,c.last/MINUTE];
  if (c.born || c.leech) a.push(c.born || 0);
  if (c.leech) a.push(1);
  return a;
}
