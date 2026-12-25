// D121: quiz answers and the pinyin split, on the real data.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { buildModel } from '../../../src/app/data/model.js';
import { judge } from '../../../src/app/lib/judge.js';
import { answerDiff, syllables } from '../../../src/app/lib/diff.js';

const c = { window: {} };
vm.runInNewContext(readFileSync('public/app/data.js', 'utf8'), c);
const model = buildModel(structuredClone(c.window.KB_DATA));
const plain = (s) => s.normalize('NFD').replace(/[\u0300\u0301\u0303\u0309\u0323]/g, '').normalize('NFC');
const texts = (s) => syllables(s, 'zh').map((x) => x.text);

describe('A: pinyin split n|g', () => {
  it('never makes a syllable that starts with ng', () => {
    const bad = [...model.WORD_BY_ID.values()].filter((w) => w.p && texts(w.p).some((s) => /^ng/.test(s))).map((w) => w.p);
    expect(bad).toEqual([]);
  });
  it('rén gōng: the right syllable is not marked wrong', () => {
    expect(answerDiff('ren gung', 'réngōng', 'zh').typed.map((p) => p.ok)).toEqual([true, false]);
  });
});
describe('B: Vietnamese typed without spaces and tone marks', () => {
  it('giaovien is accepted, so hocsinh is too', () => {
    expect(judge('giaovien', 'vi', ['giáo viên'.replace('ê', 'e')])).toBe('ok');
    expect(judge('hocsinh', 'vi', ['học sinh'])).toBe('ok');
  });
  it('holds for every deck word', () => {
    const bad = model.WORDS.filter((w) => w.v && judge(plain(w.v).replace(/ /g, ''), 'vi', [w.v]) !== 'ok').map((w) => w.v);
    expect(bad).toEqual([]);
  });
});
describe('C: tone numbers', () => {
  it('xue2sheng1: diff and verdict agree', () => {
    expect(answerDiff('xue2sheng1', 'xuéshēng', 'zh').typed.every((p) => p.ok)).toBe(true);
    expect(judge('xue2sheng1', 'zh', ['xuéshēng'])).toBe('ok');
  });
});
describe('D: full-width input of a Japanese IME', () => {
  it('Chinese with U+3000', () => expect(judge('xué　shēng', 'zh', ['xuéshēng'])).toBe('ok'));
  it('full-width letters zh', () => expect(judge('ｘｕｅｓｈｅｎｇ', 'zh', ['xuéshēng'])).toBe('ok'));
  it('full-width letters vi', () => expect(judge('ｈｏｃ　ｓｉｎｈ', 'vi', ['học sinh'])).toBe('ok'));
});
