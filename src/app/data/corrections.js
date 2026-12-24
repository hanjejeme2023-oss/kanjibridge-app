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

  return { ...kb, words: kb.words.map((row) => words.get(row.word_id)), ff_meanings: [...meanings.values()] };
}
