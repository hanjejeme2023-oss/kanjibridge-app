// D115: the automatic data check, on the imported data with the corrections applied.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import SPANS from '../../src/app/data/example-ja-spans.json' with { type: 'json' };
import CORRECTIONS from '../../src/app/data/corrections.json' with { type: 'json' };
import { applyCorrections } from '../../src/app/data/corrections.js';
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

  it('applies every example fix, with the word highlighted and the Japanese highlight still found', () => {
    const model = buildModel(window.KB_DATA, SPANS);
    for (const fix of CORRECTIONS.examples) {
      const x = model.EXAMPLES.get(`${fix.word_id}:${fix.lang}:card`);
      if (fix.sentence) expect(x.sentence, fix.word_id).toBe(fix.sentence);
      if (fix.translation) expect(x.translation, fix.word_id).toBe(fix.translation);
      expect(x.sentence.slice(x.start, x.start + x.len).toLowerCase(), fix.word_id).toBe(model.WORD_BY_ID.get(fix.word_id).v.toLowerCase());
      const span = model.JA_SPANS.get(`${fix.word_id}:${fix.lang}:card`);
      expect(x.translation, fix.word_id).toContain(span.span);
    }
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
