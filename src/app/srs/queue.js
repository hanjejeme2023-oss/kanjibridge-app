// Today's queue per language and Together (docs/STAGE3_SPEC.md §5). Pure: no DOM access, the time is passed in.
import { cardsOf, MINUTE } from './store.js';
import { dayNumber, dayStart, nextDayStart } from './day.js';
import { listeningOn, deck } from './config.js';
import { seededUnit } from '../../srs/sm2.js';
import { ctx, fullOrder, newCardOrder } from './context.js';
import { getDay, knownKeys, newPlacesLeft } from './today.js';

export const REVIEW_CAP = 200; // per language per study day (§5.1 item 2, D44)

const ms = (now) => (now instanceof Date ? now.getTime() : Number(now));

// Builds the queue of `lang` with the details the counts and the owner panel need.
export function buildQueue(lang, { now, mode = 'main' } = {}) {
  const t = ms(now);
  const start = dayStart(t), end = nextDayStart(t);
  const day = getDay(t);
  const ld = day[lang];
  const known = new Set(knownKeys());
  const skipped = new Set(ld.skipped);
  const listenOn = listeningOn(lang), voice = !!ctx.hasVoice(lang);
  const newToday = new Set(ld.new);
  const ffToday = new Set(day.ff.items);
  const records = cardsOf(lang);

  const gradedToday = new Map(); // wordId -> Set of types graded today
  let capUsed = 0;
  const learningNow = [], learningLater = [], reviews = [], born = [];
  const hidden = { listeningOff: 0, noVoice: 0 };

  for (const [id, arr] of Object.entries(records)) {
    const sep = id.lastIndexOf(':');
    const wordId = id.slice(0, sep), type = id.slice(sep + 1);
    if (!ctx.has(wordId, lang)) continue;
    const key = `${wordId}:${lang}:${type}`;
    const state = arr[3];
    const started = arr[7] > 0 && arr[7] * MINUTE >= start;
    if (started) {
      if (!gradedToday.has(wordId)) gradedToday.set(wordId, new Set());
      gradedToday.get(wordId).add(type);
      // Reviews done today use the cap; today's new cards and the False friends tab do not.
      const learnTab = type === 'f' && (state <= 1 || ffToday.has(key));
      if (!(type === 'r' && newToday.has(wordId)) && !learnTab) capUsed++;
    }
    if (known.has(key) || skipped.has(key)) continue;
    // A false-friend card stays in the Learn tab until it graduates (§7.1).
    if (type === 'f' && state <= 1) continue;
    const due = arr[0] * MINUTE;
    if (due >= end) continue;
    // D123: `due` is a moment. After a trip west, or with a later start hour, that moment belongs to the study day before.
    // Only the study day of `due` itself is left out, so a card waits one day at most.
    if (state === 2 && due >= start && dayNumber(t) === dayNumber(arr[7] * MINUTE) + arr[1] - 1) continue;
    if (type === 'l' && (!listenOn || !voice)) { hidden[listenOn ? 'noVoice' : 'listeningOff']++; continue; }
    const item = { key, wordId, lang, type, state, due, started };
    if (state === 1 || state === 3) (due <= t ? learningNow : learningLater).push({ ...item, kind: 'learning' });
    else if (state === 2) reviews.push({ ...item, kind: 'review', tie: seededUnit(key, start / 1000) });
    else born.push({ ...item, kind: 'born' });
  }

  const byDue = (a, b) => a.due - b.due || a.key.localeCompare(b.key);
  learningNow.sort(byDue);
  learningLater.sort(byDue);
  reviews.sort((a, b) => a.due - b.due || a.tie - b.tie);
  born.sort(byDue);

  // Siblings (§5.5): one card per word and language per study day.
  const claimed = new Map();
  const held = (item) => {
    if (item.started) return false; // learning steps of a card started today are not held
    const graded = gradedToday.get(item.wordId);
    if (graded && [...graded].some((type) => type !== item.type)) return true;
    const owner = claimed.get(item.wordId);
    if (owner && owner !== item.key) return true;
    claimed.set(item.wordId, item.key);
    return false;
  };

  const out = [];
  let heldBySibling = 0;
  for (const item of learningNow) { if (held(item)) heldBySibling++; else out.push(item); }

  let room = Math.max(0, deck().reviewLimit - capUsed), overCap = 0;
  for (const item of reviews.concat(born)) {
    if (room === 0) { overCap++; continue; }
    if (held(item)) { heldBySibling++; continue; }
    out.push(item);
    room--;
  }

  // New reading cards (§5.1 item 5): introduced ones stay until graded; then fresh ones up to today's places.
  const isNew = (wordId) => !records[`${wordId}:r`] && ctx.has(wordId, lang);
  const newOk = (wordId) => { const key = `${wordId}:${lang}:r`; return !known.has(key) && !skipped.has(key); };
  const newItem = (wordId, introduced) => ({ key: `${wordId}:${lang}:r`, wordId, lang, type: 'r', state: 0, due: null, started: false, kind: 'new', introduced });
  for (const wordId of ld.new) {
    if (!isNew(wordId) || !newOk(wordId)) continue;
    const item = newItem(wordId, true);
    if (held(item)) { heldBySibling++; continue; }
    out.push(item);
  }
  // A new card that was skipped or marked "Already know" does not use a place (§5.5, D47).
  let places = newPlacesLeft(lang, ld, mode);
  if (places > 0) {
    for (const wordId of newCardOrder(lang)) {
      if (places === 0) break;
      if (newToday.has(wordId) || !isNew(wordId) || !newOk(wordId)) continue;
      const item = newItem(wordId, false);
      if (held(item)) { heldBySibling++; continue; }
      out.push(item);
      places--;
    }
  }

  for (const item of learningLater) out.push(item); // shown early only when nothing else is left (§5.2)

  return { items: out, capUsed, overCap, heldBySibling, hidden };
}

// D114: the words of `lang` not started yet (no reading card, not "Already know") and the days they take at `perDay`.
export function daysLeft(lang, perDay) {
  const records = cardsOf(lang), known = new Set(knownKeys());
  const words = fullOrder(lang).filter((id) => !records[`${id}:r`] && !known.has(`${id}:${lang}:r`)).length;
  return { words, days: perDay > 0 ? Math.ceil(words / perDay) : null };
}

// §4.2 todayQueue: the ordered queue of one language. The first item is the card to show now.
export function todayQueue(lang, opts = {}) { return buildQueue(lang, opts).items; }

const dueNowLearning = (item, t) => item.kind === 'learning' && item.due <= t;
const laterLearning = (item, t) => item.kind === 'learning' && item.due > t;
const byDue = (a, b) => a.due - b.due || a.key.localeCompare(b.key);

// §5.7 Together: learning steps due now first (either language), then one card from each language in turn,
// starting with the language that did not give the previous card (`last`; Vietnamese first when none).
export function togetherQueue({ now, mode = 'main', last = null } = {}) {
  const t = ms(now);
  const q = { zh: todayQueue('zh', { now: t, mode }), vi: todayQueue('vi', { now: t, mode }) };
  const all = q.zh.concat(q.vi);
  const first = all.filter((item) => dueNowLearning(item, t)).sort(byDue);
  const tail = all.filter((item) => laterLearning(item, t)).sort(byDue);
  const mid = {
    zh: q.zh.filter((item) => item.kind !== 'learning'),
    vi: q.vi.filter((item) => item.kind !== 'learning'),
  };
  const order = last === 'vi' ? ['zh', 'vi'] : ['vi', 'zh'];
  const mixed = [];
  for (let i = 0; i < Math.max(mid.zh.length, mid.vi.length); i++) {
    for (const lang of order) if (i < mid[lang].length) mixed.push(mid[lang][i]);
  }
  return first.concat(mixed, tail);
}

// §5.3: a language is done when nothing is due now and no learning card waits for today.
export function isDone(lang, opts = {}) { return todayQueue(lang, opts).length === 0; }
