// D115: the automatic data check, on the imported data with the corrections applied.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import SPANS from '../../src/app/data/example-ja-spans.json' with { type: 'json' };
import CORRECTIONS from '../../src/app/data/corrections.json' with { type: 'json' };
import { applyCorrections, exampleFixKey } from '../../src/app/data/corrections.js';
import { buildModel } from '../../src/app/data/model.js';

const window = {};
vm.runInNewContext(readFileSync('public/app/data.js', 'utf8'), { window });
const raw = JSON.parse(JSON.stringify(window.KB_DATA));
const fixed = applyCorrections(raw, CORRECTIONS);
const byId = (kb) => new Map(kb.words.map((row) => [row.word_id, row]));

describe('data corrections (D115)', () => {
  it('every entry fits the imported data', () => {
    const words = byId(raw), after = byId(fixed);
    for (const c of CORRECTIONS.fields) expect([words.get(c.word_id)?.[c.field] ?? null, after.get(c.word_id)[c.field]], c.word_id).toEqual([c.old, c.new]);
    for (const w of CORRECTIONS.warnings) {
      expect(words.get(w.word_id)?.vi, w.word_id).toBe(w.vi);
      expect((words.get(w.word_id).false_friend || '').split(';'), w.word_id).not.toContain('vi');
    }
  });

  it('applies every corrected meaning', () => {
    const find = (kb, c) => kb.ff_meanings.find((row) => row.word_id === c.word_id && row.lang === c.lang)?.meaning_ja;
    for (const c of CORRECTIONS.meanings) expect([find(raw, c), find(fixed, c)], c.word_id).toEqual([c.old, c.new]);
  });

  it('applies every Chinese warning and corrected reading', () => {
    const words = byId(raw), after = byId(fixed);
    const find = (kb, id, lang) => kb.ff_meanings.find((row) => row.word_id === id && row.lang === lang);
    for (const id of CORRECTIONS.warningsZh) {
      expect((words.get(id).false_friend || '').split(';'), id).not.toContain('zh');
      expect(after.get(id).false_friend.split(';'), id).toContain('zh');
    }
    for (const c of CORRECTIONS.readings) {
      expect([find(raw, c.word_id, c.lang).reading, find(fixed, c.word_id, c.lang).reading], c.word_id).toEqual([c.old, c.new]);
    }
  });

  it('applies every corrected syllable, and the syllables of the word then spell its reading (D126)', () => {
    const find = (kb, id) => kb.word_chars.filter((row) => row.word_id === id).sort((left, right) => left.position - right.position);
    for (const c of CORRECTIONS.syllables) {
      expect(find(raw, c.word_id).find((row) => row.position === c.position).vi_syllable, c.word_id).toBe(c.old);
      expect(find(fixed, c.word_id).map((row) => row.vi_syllable).join(' '), c.word_id).toBe(byId(fixed).get(c.word_id).vi);
    }
    expect(byId(fixed).get('w06892').vi).toBe('quảng nghĩa');
    expect(buildModel(raw, SPANS).SRS_ORDER).toEqual(buildModel(raw, SPANS, { corrections: { ...CORRECTIONS, fields: CORRECTIONS.fields.filter((c) => c.field !== 'vi'), syllables: [] } }).SRS_ORDER);
  });

  it('applies every corrected character note', () => {
    const before = new Map(raw.char_notes), after = new Map(fixed.char_notes);
    for (const c of CORRECTIONS.notes) expect([before.get(c.char_id), after.get(c.char_id)], c.char_id).toEqual([c.old, c.new]);
  });

  it('applies every passage fix, with known words and a gloss or a word on every token', () => {
    const words = byId(raw), find = (kb, id) => kb.passages.find((row) => row.passage_id === id);
    for (const fix of CORRECTIONS.passages) {
      const before = find(raw, fix.passage_id), after = find(fixed, fix.passage_id);
      if (fix.new) expect([before.translation_ja, after.translation_ja], fix.passage_id).toEqual([fix.old, fix.new]);
      const texts = before.tokens.map((token) => token.t);
      for (const run of (fix.tokens || []).slice().sort((left, right) => right.at - left.at)) {
        expect(texts.splice(run.at, run.old.length, ...run.new.map((token) => token.t)), `${fix.passage_id} ${run.at}`).toEqual(run.old);
      }
      expect(after.tokens.map((token) => token.t), fix.passage_id).toEqual(texts);
      for (const token of after.tokens) {
        if (token.word_id) expect(words.has(token.word_id), `${fix.passage_id} ${token.t}`).toBe(true);
        else expect(!!token.gloss_ja || token.punct, `${fix.passage_id} ${token.t}`).toBe(true);
      }
    }
  });

  it('applies every example fix, with the word highlighted and the Japanese highlight still found', () => {
    const model = buildModel(window.KB_DATA, SPANS);
    for (const fix of CORRECTIONS.examples) {
      const x = model.EXAMPLES.get(exampleFixKey(fix));
      if (fix.sentence) expect(x.sentence, fix.word_id).toBe(fix.sentence);
      if (fix.translation) expect(x.translation, fix.word_id).toBe(fix.translation);
      if (fix.pinyin) expect(x.pinyin, fix.word_id).toBe(fix.pinyin);
      if (fix.lang === 'zh' && fix.sentence) expect(fix.pinyin, fix.word_id).toBeTruthy();
      const word = model.WORD_BY_ID.get(fix.word_id);
      expect(x.sentence.slice(x.start, x.start + x.len).toLowerCase(), fix.word_id).toBe((fix.lang === 'zh' ? word.z : word.v).toLowerCase());
      const span = model.JA_SPANS.get(exampleFixKey(fix));
      if (!span.none) expect(x.translation, fix.word_id).toContain(span.span);
    }
  });

  it('adds every new example (D124) to a word without one, with both highlights, and keeps the study order (D89)', () => {
    const model = buildModel(window.KB_DATA, SPANS), before = buildModel(window.KB_DATA, SPANS, { corrections: { ...CORRECTIONS, newExamples: [] } });
    expect(new Set(CORRECTIONS.newExamples.map(exampleFixKey)).size).toBe(CORRECTIONS.newExamples.length);
    for (const added of CORRECTIONS.newExamples) {
      const key = exampleFixKey(added), x = model.EXAMPLES.get(key);
      expect(before.EXAMPLES.has(key), key).toBe(false);
      expect([x.sentence, x.translation, x.late], key).toEqual([added.sentence, added.translation, true]);
      expect(x.sentence.slice(x.start, x.start + x.len).toLowerCase(), key).toBe(model.WORD_BY_ID.get(added.word_id).v.toLowerCase());
      expect(x.translation, key).toContain(model.JA_SPANS.get(key).span);
    }
    expect(model.EXAMPLES.size).toBe(before.EXAMPLES.size + CORRECTIONS.newExamples.length);
    expect(model.SRS_ORDER).toEqual(before.SRS_ORDER);
  });

  it('keeps every word and id in place and does not change the input', () => {
    expect(fixed.words.map((row) => row.word_id)).toEqual(raw.words.map((row) => row.word_id));
    expect(raw).toEqual(window.KB_DATA);
  });

  it('gives every warning one meaning card with text, and no language twice', () => {
    const rows = new Map();
    for (const row of fixed.ff_meanings) {
      const key = `${row.word_id}:${row.lang}`;
      expect(rows.has(key), key).toBe(false);
      rows.set(key, row);
    }
    for (const word of fixed.words) {
      for (const lang of (word.false_friend || '').split(';').filter(Boolean)) {
        const row = rows.get(`${word.word_id}:${lang}`);
        expect(row?.is_trap, `${word.word_id} ${lang}`).toBe(true);
        expect(row.meaning_ja, `${word.word_id} ${lang}`).toBeTruthy();
      }
    }
  });

  it('introduces one card per Vietnamese word and spelling', () => {
    const model = buildModel(window.KB_DATA);
    const seen = new Set();
    for (const id of model.SRS_ORDER.vi) {
      const word = model.WORD_BY_ID.get(id);
      const key = `${word.v}|${word.j}`;
      expect(seen.has(key), `${id} ${key}`).toBe(false);
      seen.add(key);
    }
  });
});
