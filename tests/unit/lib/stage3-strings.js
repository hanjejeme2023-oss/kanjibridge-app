import { readFileSync } from 'node:fs';

// Rows of docs/STAGE3_STRINGS.md: { key: { ja, en, ko } } with the new value of changed rows
// (null = unchanged in that language) and `removed` for removed keys.
export function stage3Rows() {
  const doc = readFileSync('docs/STAGE3_STRINGS.md', 'utf8');
  const rows = {};
  for (const line of doc.split('\n')) {
    const match = /^\| `([a-z0-9_.]+)` \|/.exec(line);
    if (!match) continue;
    const cells = line.split('|').slice(1, -1).map(cell => cell.trim());
    const memo = cells[4] || '';
    const values = cells.slice(1, 4).map(cell => {
      if (!cell.includes(' → ')) return cell;
      const next = cell.split(' → ')[1].trim();
      if (next === '**unchanged**') return null;
      if (!/^\*\*.*\*\*$/.test(next)) throw new Error(`unexpected changed cell: ${cell}`);
      return next.slice(2, -2);
    });
    rows[match[1]] = { ja: values[0], en: values[1], ko: values[2], removed: memo.startsWith('**removed**') };
  }
  return rows;
}
