// D91/D92: every example has exactly one highlight entry, and the exceptions file matches the data.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { exampleKey, NONE_REASONS, splitJa } from '../../src/app/lib/ja-mark.js';
import { buildModel } from '../../src/app/data/model.js';
import { renderExceptions } from '../../scripts/ja-exceptions.mjs';

const context = { window: {} };
vm.runInNewContext(readFileSync('public/app/data.js', 'utf8'), context);
const data = context.window.KB_DATA;
const entries = JSON.parse(readFileSync('src/app/data/example-ja-spans.json', 'utf8'));
const { EXAMPLES: examples, JA_SPANS: spans } = buildModel(data, entries);

describe('splitJa', () => {
  it('finds the requested occurrence', () => {
    expect(splitJa('水と水', { span: '水', occurrence: 1 })).toEqual(['', '水', 'と水']);
    expect(splitJa('水と水', { span: '水', occurrence: 2 })).toEqual(['水と', '水', '']);
  });

  it('returns null for anything that cannot be highlighted', () => {
    for (const entry of [undefined, { none: 'merged' }, { span: '', occurrence: 1 }, { span: '火', occurrence: 1 },
      { span: '水', occurrence: 3 }, { span: '水', occurrence: 0 }, { span: '水' }]) {
      expect(splitJa('水と水', entry), JSON.stringify(entry)).toBeNull();
    }
  });
});

describe('example highlight data', () => {
  it('has every example key exactly once and no others', () => {
    const keys = entries.map((entry) => entry.key);
    expect(data.examples).toHaveLength(10367);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.slice().sort()).toEqual([...examples].filter(([, x]) => !x.late).map(([key]) => key).sort());
  });

  it('has a valid span, or a listed reason, for every entry', () => {
    const bad = [...spans.values()].filter((entry) => {
      const x = examples.get(entry.key);
      if (entry.none !== undefined) {
        return !NONE_REASONS.includes(entry.none) || entry.span !== undefined || (entry.none === 'other' && !entry.note);
      }
      return exampleKey(x) !== entry.key || entry.span.trim() !== entry.span
        || splitJa(x.translation, entry)?.join('') !== x.translation;
    });
    expect(bad).toEqual([]);
  });

  it('matches docs/JA_HIGHLIGHT_EXCEPTIONS.md', () => {
    expect(readFileSync('docs/JA_HIGHLIGHT_EXCEPTIONS.md', 'utf8')).toBe(renderExceptions(data.examples, entries));
  });
});
