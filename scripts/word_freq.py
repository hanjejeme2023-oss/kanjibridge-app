"""Write src/app/data/word-freq.json: how common each deck word is, used only for the new-card order (D113).

vi: times the word's syllables appear in a row in Vietnamese Wikipedia (Wiki-40B, CC BY-SA 3.0).
    Download the six wiki40b-*.tfrecord-* files of
    https://storage.googleapis.com/tfds-data/datasets/wiki40b/vi/1.3.0/ (about 520 MB) into one folder.
zh: Zipf frequency of the simplified form from wordfreq 3.1.1 (CC BY-SA 4.0):
    pip install 'wordfreq[cjk]==3.1.1'

Usage: python3 scripts/word_freq.py <folder with the wiki40b files>
"""
import glob
import json
import re
import sys
import unicodedata

import wordfreq

TONES = '\u0300\u0301\u0303\u0309\u0323'


def key(syllable):
    """The same key wherever the tone mark is written (hoà = hòa)."""
    parts = unicodedata.normalize('NFD', syllable.lower())
    base = ''.join(c for c in parts if c not in TONES)
    return unicodedata.normalize('NFC', base) + ''.join(c for c in parts if c in TONES)


def vi_counts(words, folder):
    grams = {tuple(key(s) for s in word.split()): 0 for word in words}
    longest = max(map(len, grams))
    keys = {}
    run = re.compile(r'[^\W\d_]+(?: [^\W\d_]+)*')  # syllables with only spaces between them
    files = sorted(glob.glob(f'{folder}/wiki40b-*'))
    if len(files) != 6:
        sys.exit(f'expected 6 wiki40b files in {folder}, found {len(files)}')
    for name in files:
        with open(name, 'rb') as handle:
            text = unicodedata.normalize('NFC', handle.read().decode('utf-8', 'ignore')).lower()
        for match in run.finditer(text):
            found = [keys.get(s) or keys.setdefault(s, key(s)) for s in match.group().split(' ')]
            for size in range(1, min(longest, len(found)) + 1):
                for gram in zip(*(found[i:] for i in range(size))):
                    if gram in grams:
                        grams[gram] += 1
    return {word: grams[tuple(key(s) for s in word.split())] for word in words}


def main():
    with open('public/app/data.js', encoding='utf8') as handle:
        raw = handle.read()
    data = json.loads(raw[raw.index('{'):raw.rindex('}') + 1])
    deck = [w for w in data['words'] if w.get('card_eligible') and len(w['trad']) > 1]
    counts = vi_counts(sorted({w['vi'] for w in deck if w.get('vi')}), sys.argv[1])
    out = {
        'vi': {w['word_id']: counts[w['vi']] for w in deck if w.get('vi')},
        'zh': {w['word_id']: wordfreq.zipf_frequency(w['simp'], 'zh') for w in deck if w.get('pinyin')},
    }
    with open('src/app/data/word-freq.json', 'w', encoding='utf8') as handle:
        json.dump(out, handle, separators=(',', ':'), sort_keys=True)
        handle.write('\n')
    print({lang: len(table) for lang, table in out.items()})


main()
