import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { answerDiff, bestDiff, syllables } from '../../src/app/lib/diff.js';

const words = (text, lang) => syllables(text, lang).map((s) => s.text);
const marks = (parts) => parts.map((p) => `${p.sep}${p.ok ? p.text : `[${p.text}]`}`).join('');

describe('typed-answer difference (§6.4)', () => {
  it('splits pinyin into syllables', () => {
    expect(words('bànnián', 'zh')).toEqual(['bàn', 'nián']);
    expect(words('běibian', 'zh')).toEqual(['běi', 'bian']);
    expect(words('guójiā', 'zh')).toEqual(['guó', 'jiā']);
    expect(words("xī'ān", 'zh')).toEqual(['xī', 'ān']);
    expect(words('érzi', 'zh')).toEqual(['ér', 'zi']);
    expect(words('nǚrén', 'zh')).toEqual(['nǚ', 'rén']);
    expect(words('kěnéng', 'zh')).toEqual(['kě', 'néng']);
    expect(words('zhèngzhì', 'zh')).toEqual(['zhèng', 'zhì']);
    expect(words('guo jia', 'zh')).toEqual(['guo', 'jia']);
    expect(words('guo2jia1', 'zh')).toEqual(['guo2', 'jia1']);
    expect(words('nv3ren', 'zh')).toEqual(['nv3', 'ren']);
  });

  it('splits Vietnamese at spaces', () => {
    expect(words('quốc gia', 'vi')).toEqual(['quốc', 'gia']);
    expect(words('  quoc   ja ', 'vi')).toEqual(['quoc', 'ja']);
  });

  it('marks matching and differing syllables, tone marks optional', () => {
    const d = answerDiff('quôc ja', 'quốc gia', 'vi');
    expect(marks(d.typed)).toBe('quôc [ja]');
    expect(marks(d.answer)).toBe('quốc [gia]');
    expect(marks(answerDiff('quoocs gia', 'quốc gia', 'vi').typed)).toBe('quoocs gia'); // Telex as today
    expect(marks(answerDiff('quoc gia', 'quốc gia', 'vi').typed)).toBe('[quoc] gia'); // vowel shapes count, as in judge()
    expect(marks(answerDiff('guojia', 'guójiā', 'zh').typed)).toBe('guojia');
    expect(marks(answerDiff('guo jie', 'guójiā', 'zh').answer)).toBe('guó[jiā]');
  });

  it('marks extra and missing syllables as different', () => {
    expect(marks(answerDiff('quôc', 'quốc gia', 'vi').answer)).toBe('quốc [gia]');
    expect(marks(answerDiff('quôc gia vang', 'quốc gia', 'vi').typed)).toBe('quôc gia [vang]');
  });

  it('chooses the accepted answer with the most matching syllables', () => {
    expect(bestDiff('hoc sinh', ['học trò', 'học sinh'], 'vi').answer).toBe('học sinh');
    expect(bestDiff('zzz', ['học trò', 'học sinh'], 'vi').answer).toBe('học trò');
  });
});

// D67 (Open note 34): a second tone mark starts a new syllable, so each syllable of the 11 words like "běiōu" is compared correctly.
describe('typed-answer difference: words without an apostrophe (D67)', () => {
  const ELEVEN = [['提案', 'tíàn', ['tí', 'àn']], ['議案', 'yìàn', ['yì', 'àn']], ['北歐', 'běiōu', ['běi', 'ōu']], ['西歐', 'xīōu', ['xī', 'ōu']],
    ['孤兒院', 'gūéryuàn', ['gū', 'ér', 'yuàn']], ['小兒', 'xiǎoér', ['xiǎo', 'ér']], ['博愛', 'bóài', ['bó', 'ài']], ['第二', 'dìèr', ['dì', 'èr']],
    ['幼兒', 'yòuér', ['yòu', 'ér']], ['日耳曼', 'rìěrmàn', ['rì', 'ěr', 'màn']], ['一石二鳥', 'yīshíèrniǎo', ['yī', 'shí', 'èr', 'niǎo']]];

  it('splits the 11 deck words into one syllable per character', () => {
    for (const [han, pinyin, expected] of ELEVEN) {
      expect(words(pinyin, 'zh'), pinyin).toEqual(expected);
      expect(expected, `${han}: one syllable per character`).toHaveLength([...han].length);
    }
  });

  it('compares each syllable: typed with a space, with a wrong second syllable, with and without tone marks', () => {
    expect(marks(answerDiff('bei ou', 'běiōu', 'zh').typed)).toBe('bei ou');
    expect(marks(answerDiff('bei ou', 'běiōu', 'zh').answer)).toBe('běiōu');
    expect(marks(answerDiff('bei wu', 'běiōu', 'zh').typed)).toBe('bei [wu]');
    expect(marks(answerDiff('bei wu', 'běiōu', 'zh').answer)).toBe('běi[ōu]');
    expect(marks(answerDiff('gu er yuan', 'gūéryuàn', 'zh').answer)).toBe('gūéryuàn');
    expect(marks(answerDiff('běi ōu', 'běiōu', 'zh').typed)).toBe('běi ōu');
    expect(marks(answerDiff('yi shi er niao', 'yīshíèrniǎo', 'zh').answer)).toBe('yīshíèrniǎo');
  });

  it('D67 and D121 change only the pinyin with two tone marks in one chunk and those with n before g', () => {
    const context = { window: {} };
    vm.runInNewContext(readFileSync('public/app/data.js', 'utf8'), context);
    const PY_VOWEL = 'aeiouüvāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ';
    const before = new RegExp(`[^${PY_VOWEL}\\s'’\\-\\d]*[${PY_VOWEL}]+(?:ng(?![${PY_VOWEL}])|n(?![${PY_VOWEL}g])|r(?![${PY_VOWEL}]))?\\d?`, 'giu');
    const changed = [];
    let nBeforeG = 0;
    for (const row of context.window.KB_DATA.words.filter((word) => word.pinyin)) {
      const old = [...row.pinyin.normalize('NFC').matchAll(before)].map((match) => match[0]);
      const now = words(row.pinyin, 'zh');
      if (old.join('|') !== now.join('|')) {
        // D121: "réngōng" was split as ré, ngōng.
        const beforeG = old.some((part) => /^ng/i.test(part));
        if (beforeG) nBeforeG++;
        else changed.push(row.word_id);
        expect(now.some((part) => /^ng/i.test(part)), row.pinyin).toBe(false);
        expect(now.length, row.pinyin).toBeGreaterThanOrEqual(old.length + (beforeG ? 0 : 1));
        expect(now.join(''), row.pinyin).toBe(old.join(''));
      }
    }
    expect(nBeforeG).toBe(95);
    expect(changed.sort()).toEqual(['w05411', 'w08847', 'w09320', 'w09830', 'w09913', 'w11289', 'w11291', 'w11309', 'w11314', 'w11359',
      'w12373', 'w12420', 'w12675', 'w12717', 'w12751', 'w12755', 'w13216', 'w13266']);
  });
});
