import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { buildModel } from '../../src/app/data/model.js';
import { soundParts } from '../../src/app/lib/sound-only.js';

const window = {};
vm.runInNewContext(readFileSync('public/app/data.js', 'utf8'), { window });
const model = buildModel(window.KB_DATA);
const word = (j) => [...model.WORD_BY_ID.values()].find((w) => w.j === j);

describe('sound-only words (D117)', () => {
  it('pairs each character of a word Japanese does not have with its on reading and the target syllable', () => {
    expect(soundParts(word('飛機'), ['phi', 'cơ'], model.CHAR_ON)).toEqual([
      { char: '飛', on: 'ひ', sound: 'phi' }, { char: '機', on: 'き', sound: 'cơ' },
    ]);
  });

  it('gives nothing for a word Japanese has, and nothing when the syllables do not line up', () => {
    expect(soundParts(word('国家'), ['quốc', 'gia'], model.CHAR_ON)).toBeNull();
    expect(soundParts(word('飛機'), ['phi'], model.CHAR_ON)).toBeNull();
  });
});
