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
