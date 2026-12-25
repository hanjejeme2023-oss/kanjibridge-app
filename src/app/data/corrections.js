// D115: corrections to the imported data, applied when the model is built. public/app/data.js itself stays byte for byte
// as imported (DATA-MANIFEST.json). No word id changes and no row is removed, so learning records are not touched.
// The Vietnamese warnings and their meanings are AI judgements, not checked by a person.

// Returns a corrected copy of the parts of `kb` that change. An entry that no longer fits the data is left out; the unit
// test tests/unit/corrections.test.js fails on any such entry.
export function applyCorrections(kb, corrections) {
  const words = new Map(kb.words.map((row) => [row.word_id, row]));
  const change = (id, values) => words.set(id, { ...words.get(id), ...values });

  for (const { word_id: id, field, old, new: value } of corrections.fields) {
    if (words.has(id) && (words.get(id)[field] ?? null) === old) change(id, { [field]: value });
  }

  const meanings = new Map(kb.ff_meanings.map((row) => [`${row.word_id}:${row.lang}`, row]));
  for (const { word_id: id, vi, rows } of corrections.warnings) {
    const word = words.get(id);
    if (!word || word.vi !== vi) continue;
    const flags = (word.false_friend || '').split(';').filter(Boolean);
    if (flags.includes('vi')) continue;
    change(id, { false_friend: flags.concat('vi').join(';') });
    for (const row of rows) {
      const key = `${id}:${row.lang}`;
      if (!meanings.has(key)) meanings.set(key, { word_id: id, ...row });
      else if (row.lang === 'vi') meanings.set(key, { ...meanings.get(key), is_trap: true });
    }
  }

  // Chinese warnings (D120): the word already has its Chinese meaning card; only the flag was missing.
  for (const id of corrections.warningsZh || []) {
    const key = `${id}:zh`, flags = (words.get(id)?.false_friend || '').split(';').filter(Boolean);
    if (!words.has(id) || flags.includes('zh') || !meanings.get(key)?.meaning_ja) continue;
    change(id, { false_friend: flags.concat('zh').join(';') });
    meanings.set(key, { ...meanings.get(key), is_trap: true });
  }

  for (const { word_id: id, lang, old, new: value } of corrections.meanings || []) {
    const key = `${id}:${lang}`;
    if (meanings.get(key)?.meaning_ja === old) meanings.set(key, { ...meanings.get(key), meaning_ja: value });
  }
  for (const { word_id: id, lang, old, new: value } of corrections.readings || []) {
    const key = `${id}:${lang}`;
    if (meanings.get(key)?.reading === old) meanings.set(key, { ...meanings.get(key), reading: value });
  }

  // Example sentences. A row is [wordId, lang, use, sentence, pinyin, translation, start, len]; the highlight is found
  // again in the new sentence. A fix is for the `card` row unless it names another `use`.
  const fixes = new Map((corrections.examples || []).map((fix) => [exampleFixKey(fix), fix]));
  const examples = !fixes.size ? kb.examples : kb.examples.map((row) => {
    const fix = fixes.get(`${row[0]}:${row[1]}:${row[2]}`);
    if (!fix || row[3] !== fix.old) return row;
    const word = words.get(row[0]), target = row[1] === 'zh' ? word.simp || word.trad : word.vi;
    const sentence = fix.sentence || row[3], start = sentence.toLowerCase().indexOf(target.toLowerCase());
    if (start < 0) return row;
    return [row[0], row[1], row[2], sentence, fix.pinyin || row[4], fix.translation || row[5], start, target.length];
  });

  // New card examples (D124) for words that had none.
  const taken = new Set(examples.map((row) => `${row[0]}:${row[1]}:${row[2]}`));
  const added = (corrections.newExamples || []).flatMap((x) => {
    const word = words.get(x.word_id), target = x.lang === 'vi' ? word?.vi : null;
    const start = target ? x.sentence.toLowerCase().indexOf(target.toLowerCase()) : -1;
    if (start < 0 || taken.has(exampleFixKey(x))) return [];
    return [[x.word_id, x.lang, 'card', x.sentence, null, x.translation, start, target.length]];
  });

  const notes = new Map((corrections.notes || []).map((fix) => [fix.char_id, fix]));
  const char_notes = kb.char_notes.map((row) => (notes.get(row[0])?.old === row[1] ? [row[0], notes.get(row[0]).new] : row));

  // Reading passages. `tokens` lists replaced runs of tokens by their place in the imported text, `old`/`new` the translation.
  const texts = new Map((corrections.passages || []).map((fix) => [fix.passage_id, fix]));
  const passages = kb.passages.map((row) => {
    const fix = texts.get(row.passage_id);
    if (!fix) return row;
    const tokens = row.tokens.slice();
    for (const run of (fix.tokens || []).slice().sort((left, right) => right.at - left.at)) {
      if (run.old.every((text, i) => row.tokens[run.at + i]?.t === text)) tokens.splice(run.at, run.old.length, ...run.new);
    }
    return { ...row, tokens, translation_ja: fix.old === row.translation_ja ? fix.new : row.translation_ja };
  });

  // Vietnamese syllables of a corrected reading (D126), shown under each character.
  const syllables = new Map((corrections.syllables || []).map((fix) => [`${fix.word_id}:${fix.position}`, fix]));
  const word_chars = kb.word_chars.map((row) => {
    const fix = syllables.get(`${row.word_id}:${row.position}`);
    return fix && fix.old === row.vi_syllable ? { ...row, vi_syllable: fix.new } : row;
  });

  return {
    ...kb, word_chars, examples: examples.concat(added), char_notes, passages,
    words: kb.words.map((row) => words.get(row.word_id)), ff_meanings: [...meanings.values()],
  };
}

export const exampleFixKey = (fix) => `${fix.word_id}:${fix.lang}:${fix.use || 'card'}`;
