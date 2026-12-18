// Sound pairs (docs/STAGE3_1_SPEC.md §5, D56, D63–D66): the pure part. Words, syllables, the round and its order.
// Nothing here reads or writes storage: the view gives it the data it needs, and no store writer is imported (§5.6).
import { syllables } from './diff.js';

export const ROUND_SIZE = 20;
export const DIRS = ['vi-zh', 'zh-vi', 'mix'];
// Character i, its Vietnamese syllable and its Chinese syllable share one background colour; four colours in turn (§5.4).
export const COLOURS = ['#dfe3f8', '#d8efe3', '#fbe8cc', '#eedff7'];

// `kb_pairs_dir`: anything else than the three values means "mix" (spec §6).
export const normaliseDir = (value) => (DIRS.includes(value) ? value : 'mix');

// The word's characters, its Chinese syllables and its Vietnamese syllables, and whether they line up one to one (§5.2).
// The Chinese syllables use syllables() of diff.js (D67: a second tone mark starts a new syllable); the Vietnamese ones are
// split at spaces. When the counts differ the word is shown without colours and without rule tags.
export function splitWord(word) {
  const chars = [...word.j];
  const count = [...word.h].length;
  const zh = syllables(word.p, 'zh');
  const vi = syllables(word.v, 'vi');
  return { chars, zh, vi, aligned: chars.length === count && zh.length === count && vi.length === count };
}

// The words that have both readings, in the order given (§5.2). `wordOf` maps an id to the adapted word of the model.
export function pairWords(order, wordOf) {
  return order.filter((id) => { const word = wordOf(id); return !!word && !!word.p && !!word.v; });
}

// §5.3: a word is studied when it has a reviewed card of any type in either language, or is in "Already know".
// `cards` = { zh, vi } (the stored records of each language, { "<wordId>:<type>": CardArray }), `known` = card keys.
export function studiedIds({ cards, known = [] }) {
  const out = new Set();
  for (const lang of ['zh', 'vi']) {
    for (const [id, record] of Object.entries(cards?.[lang] || {})) if (record[7] > 0) out.add(id.slice(0, id.lastIndexOf(':')));
  }
  for (const key of known) out.add(String(key).split(':')[0]);
  return out;
}

function shuffled(list, random) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// §5.3 (Q7 (a), D65): up to `size` studied words at random, then the rest in the given order. A word is not taken again until
// every word of its group has been shown: `seen` (kept in memory by the caller, lost on reload) is changed by this call.
// The studied words come first inside the round.
export function pickRound({ ids, studied, seen, size = ROUND_SIZE, random = Math.random }) {
  const groups = [ids.filter((id) => studied.has(id)), ids.filter((id) => !studied.has(id))];
  const taken = [];
  groups.forEach((group, index) => {
    if (taken.length >= size || !group.length) return;
    let fresh = group.filter((id) => !seen.has(id));
    if (!fresh.length) { group.forEach((id) => seen.delete(id)); fresh = group; }
    const pick = (index === 0 ? shuffled(fresh, random) : fresh).slice(0, size - taken.length);
    pick.forEach((id) => seen.add(id));
    taken.push(...pick);
  });
  return taken;
}

// A round: the words in play, finished ones counted. `mix` is the direction drawn for each word for "Mixed" (§5.4).
export function createRound(ids, random = Math.random) {
  return { mix: Object.fromEntries(ids.map((id) => [id, random() < 0.5 ? 'vi-zh' : 'zh-vi'])), queue: ids.slice(), total: ids.length, finished: 0 };
}

export const currentId = (round) => round.queue[0] ?? null;
export const isDone = (round) => round.queue.length === 0;
// "3 / 20": finished words + 1 (never above the total). The bar is finished / total.
export const position = (round) => Math.min(round.total, round.finished + 1);
export const fraction = (round) => (round.total ? round.finished / round.total : 1);
// The direction of a word: the setting, or the one drawn at the start of the round for "Mixed".
export const directionOf = (round, id, setting) => (setting === 'mix' ? round.mix[id] || 'vi-zh' : setting);

// Again puts the word at the end of the round; Good finishes it (§5.4).
export function again(round) { if (round.queue.length) round.queue.push(round.queue.shift()); }
export function good(round) { if (round.queue.length) { round.queue.shift(); round.finished++; } }
