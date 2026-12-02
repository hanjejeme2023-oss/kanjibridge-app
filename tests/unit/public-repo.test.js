// G3-F10: the repository is public, so no tracked text file names the user folder of a PC. Write `<home>\…` instead.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const TEXT = /\.(md|js|mjs|json|css|html|yml|yaml|txt|toml)$|(^|\/)\.[a-z]+$/;
// `C:\Users\name` (also with `/` or doubled `\`), `/c/Users/name`, `C--Users-name`, `/Users/name`, `/home/name`.
// Placeholders in `<>` or `%%` are fine.
const SEP = String.raw`(?:\\{1,2}|/)`;
const USER_FOLDER = new RegExp(String.raw`(?:\bC:|/C)${SEP}Users${SEP}[^\\/<%\s…]|\bC--Users-\w|(?:^|[\s"'(])/(?:Users|home)/[a-z]`, 'im');

it('finds the forms it looks for', () => {
  for (const path of ['C:\\Users\\x\\a', 'C:\\\\Users\\\\x', 'c:/Users/x', '/c/Users/x', 'C--Users-x', ' /home/x/a']) expect(path).toMatch(USER_FOLDER);
  for (const path of ['<home>\\kanjibridge-app', '%USERPROFILE%\\a', 'C:\\Users\\<name>\\…']) expect(path).not.toMatch(USER_FOLDER);
});

it('no tracked text file contains the path of a user folder', () => {
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0')
    .filter((file) => TEXT.test(file) && !file.startsWith('public/') && file !== 'tests/unit/public-repo.test.js');
  expect(files).toContain('docs/HANDOFF.md');
  const found = files.flatMap((file) => readFileSync(file, 'utf8').split('\n')
    .flatMap((line, index) => (USER_FOLDER.test(line) ? [`${file}:${index + 1}`] : [])));
  expect(found).toEqual([]);
});
