// New-card order (docs/STAGE3_SPEC.md §5.4, D40). Pure: works on the raw data rows.
const isDeck = (row) => row.card_eligible && [...row.trad].length > 1;

// Known-kanji score 0–2: a Japanese and a Korean reading that are not rare (§2.4).
export function knownKanjiScore(row) {
  return (row.ja && row.ja_use !== 'rare' ? 1 : 0) + (row.ko && row.ko_use !== 'rare' ? 1 : 0);
}

// Character -> HSK level, matched by the character as written (key form first, then Japanese, then simplified).
export function charLevels(chars) {
  const map = new Map();
  for (const field of ['key_char', 'jp', 'simp']) {
    for (const c of chars) {
      const ch = c[field];
      if (ch && Number.isFinite(c.level) && !map.has(ch)) map.set(ch, c.level);
    }
  }
  return map;
}

// The highest HSK level among the word's characters; 99 when a character is unknown.
export function maxCharLevel(row, levels) {
  let max = 0;
  for (const ch of row.trad) max = Math.max(max, levels.has(ch) ? levels.get(ch) : 99);
  return max;
}

const level = (row) => row.level ?? 99;

// D113: inside a level the more common word comes first. `freq` = { wordId: figure }, higher is more common
// (src/app/data/word-freq.json, made by scripts/word_freq.py). A word without a figure counts as 0.
const common = (freq, a, b) => (freq[b.word_id] ?? 0) - (freq[a.word_id] ?? 0);

export function viOrder(words, freq = {}) {
  return words.filter((row) => isDeck(row) && row.vi).sort((a, b) => level(a) - level(b)
    || common(freq, a, b)
    || (a.freq_vi ?? Number.MAX_SAFE_INTEGER) - (b.freq_vi ?? Number.MAX_SAFE_INTEGER)
    || knownKanjiScore(b) - knownKanjiScore(a)
    || a.word_id.localeCompare(b.word_id)).map((row) => row.word_id);
}

export function zhOrder(words, chars, freq = {}) {
  const levels = charLevels(chars);
  const key = new Map(words.map((row) => [row.word_id, maxCharLevel(row, levels)]));
  return words.filter((row) => isDeck(row) && row.pinyin).sort((a, b) => level(a) - level(b)
    || common(freq, a, b)
    || key.get(a.word_id) - key.get(b.word_id)
    || knownKanjiScore(b) - knownKanjiScore(a)
    || a.word_id.localeCompare(b.word_id)).map((row) => row.word_id);
}

// `skip` = { vi: [wordId] }: second copies of one card (D115), never introduced as new.
export function buildOrders(kb, freq = {}, skip = {}) {
  const without = (order, ids = []) => { const out = new Set(ids); return order.filter((id) => !out.has(id)); };
  return { zh: without(zhOrder(kb.words, kb.chars, freq.zh), skip.zh), vi: without(viOrder(kb.words, freq.vi), skip.vi) };
}
