// G3-F10 / S2: public files must not contain absolute home-directory paths.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const SEP = String.raw`(?:\\{1,2}|/)`;
const USER_FOLDER = new RegExp(String.raw`(?:\bC:|/C)${SEP}Users${SEP}[^\\/<%\s…]|\bC--Users-\w|/(?:Users|home)/[^/<%\s…]`, 'im');
const unixHome = name => '/' + 'Users/' + name;

it('finds home paths in Markdown, quotes, links and Windows forms', () => {
  const slash = String.fromCharCode(92);
  const windows = ['C:', 'Users', 'x', 'a'].join(slash);
  for (const path of [windows, windows.replaceAll(slash,slash+slash), ['c:', 'Users','x'].join('/'),
    ['','c','Users','x'].join('/'), ['C','Users','x'].join('--').replace('--x','-x'), ' /'+'home/x/a',
    unixHome('x'), '`' + unixHome('x') + '/a`', '[repo](' + unixHome('x') + ')', '"' + unixHome('x') + '"']) {
    expect(path).toMatch(USER_FOLDER);
  }
  for (const path of ['<home>\\kanjibridge-app', '%USERPROFILE%\\a', 'C:\\Users\\<name>\\…', '../kanjibridge-vi-prep']) expect(path).not.toMatch(USER_FOLDER);
});

it('no tracked text file contains an absolute home path, including this guard', () => {
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
  expect(files).toContain('docs/HANDOFF.md');
  const found = files.flatMap(file => {
    const bytes = readFileSync(file);
    if (bytes.includes(0)) return [];
    return bytes.toString('utf8').split('\n').flatMap((line, index) =>
      USER_FOLDER.test(line) ? [`${file}:${index + 1}`] : []);
  });
  expect(found).toEqual([]);
});
