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

  for (const { word_id: id, lang, old, new: value } of corrections.meanings || []) {
    const key = `${id}:${lang}`;
    if (meanings.get(key)?.meaning_ja === old) meanings.set(key, { ...meanings.get(key), meaning_ja: value });
  }

  // Card example sentences. A row is [wordId, lang, use, sentence, pinyin, translation, start, len]; the highlight is found
  // again in the new sentence. These are Vietnamese rows only.
  const fixes = new Map((corrections.examples || []).map((fix) => [`${fix.word_id}:${fix.lang}`, fix]));
  const examples = !fixes.size ? kb.examples : kb.examples.map((row) => {
    const fix = row[2] === 'card' && fixes.get(`${row[0]}:${row[1]}`);
    if (!fix || row[3] !== fix.old) return row;
    const sentence = fix.sentence || row[3], target = words.get(row[0]).vi;
    const start = sentence.toLowerCase().indexOf(target.toLowerCase());
    if (start < 0) return row;
    return [row[0], row[1], row[2], sentence, row[4], fix.translation || row[5], start, target.length];
  });

  return { ...kb, examples, words: kb.words.map((row) => words.get(row.word_id)), ff_meanings: [...meanings.values()] };
}
