import { readFileSync } from 'node:fs';

// Rows of docs/STAGE3_1_STRINGS.md §2 and §3: { key: { ja, en, ko } }. The rows start with the ★ approval mark.
export function stage31Rows() {
  const doc = readFileSync('docs/STAGE3_1_STRINGS.md', 'utf8');
  const rows = {};
  for (const line of doc.split('\n')) {
    const match = /^\| ★ \| `([a-z0-9_.]+)` \|/.exec(line);
    if (!match) continue;
    const cells = line.split('|').slice(1, -1).map(cell => cell.trim());
    rows[match[1]] = { ja: cells[2], en: cells[3], ko: cells[4] };
  }
  return rows;
}
