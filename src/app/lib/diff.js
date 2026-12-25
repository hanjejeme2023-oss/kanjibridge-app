// Typed-answer difference (docs/STAGE3_SPEC.md §6.4): the typed answer and the correct one, syllable by syllable,
// compared with the existing keys (viKey, pyKey; tone marks optional as today). Pure, no DOM.
import { plainWidth, pyKey, viKey } from './judge.js';

const PY_VOWEL = 'aeiouüvāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ';
// One pinyin syllable: optional initial, vowels, then n/ng/r only when no vowel follows (so "bànnián" -> bàn, nián; "réngōng" -> rén, gōng).
const PY_SYLLABLE = new RegExp(`[^${PY_VOWEL}\\s'’\\-\\d]*[${PY_VOWEL}]+(?:ng(?![${PY_VOWEL}])|n(?![${PY_VOWEL}])|r(?![${PY_VOWEL}]))?\\d?`, 'giu');

// D67 (Open note 34): a pinyin syllable has one tone mark. Where the data has no apostrophe, a chunk can hold two syllables
// ("běiōu", "tíàn"); a second tone mark starts a new syllable, at the vowel that carries it.
const PY_TONED = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/gu;
function splitAtTones(chunk) {
  const cuts = [...chunk.matchAll(PY_TONED)].map((match) => match.index).slice(1);
  if (!cuts.length) return [{ text: chunk, offset: 0 }];
  const bounds = [0, ...cuts, chunk.length];
  return bounds.slice(0, -1).map((start, i) => ({ text: chunk.slice(start, bounds[i + 1]), offset: start }));
}

// Splits text into syllables, keeping what lies between them so the typed text can be shown as typed.
export function syllables(text, lang) {
  const value = String(text ?? '');
  const parts = [];
  if (lang === 'vi') {
    for (const match of value.matchAll(/\S+/g)) parts.push({ text: match[0], at: match.index });
  } else {
    for (const match of value.normalize('NFC').matchAll(PY_SYLLABLE)) {
      for (const piece of splitAtTones(match[0])) parts.push({ text: piece.text, at: match.index + piece.offset });
    }
  }
  return parts;
}

const key = (syllable, lang, typed) => (lang === 'zh' ? pyKey(syllable.replace(/\d/g, '')) : viKey(syllable, typed));

// Returns { typed: [{text, ok, sep}], answer: [{text, ok, sep}] } where sep is the text before the syllable.
export function answerDiff(typed, answer, lang) {
  typed = plainWidth(typed);
  const t = syllables(typed, lang), a = syllables(answer, lang);
  const typedText = typed;
  const answerText = String(answer ?? '');
  const withSep = (parts, text) => parts.map((part, i) => ({
    text: part.text,
    sep: text.slice(i ? parts[i - 1].at + parts[i - 1].text.length : 0, part.at),
  }));
  const ts = withSep(t, typedText), as = withSep(a, answerText);
  ts.forEach((part, i) => { part.ok = i < as.length && key(part.text, lang, true) === key(as[i].text, lang, false); });
  as.forEach((part, i) => { part.ok = i < ts.length && ts[i].ok; });
  return { typed: ts, answer: as };
}

// The best of several accepted answers: the one with the most matching syllables (the first on a tie).
export function bestDiff(typed, answers, lang) {
  let best = null;
  for (const answer of answers.filter(Boolean)) {
    const diff = answerDiff(typed, answer, lang);
    const score = diff.answer.filter((part) => part.ok).length - Math.abs(diff.typed.length - diff.answer.length) / 100;
    if (!best || score > best.score) best = { score, answer, diff };
  }
  return best;
}
