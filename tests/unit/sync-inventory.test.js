import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

const files = root => readdirSync(root, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? files(`${root}/${e.name}`) : [`${root}/${e.name}`]);
it('Appendix A accounts for every literal app storage key and the dynamic families', () => {
  const appendix = readFileSync('docs/STAGE4_SPEC.md', 'utf8').split('## Appendix A')[1];
  const source = files('src/app').filter(f => f.endsWith('.js')).map(f => readFileSync(f, 'utf8')).join('\n');
  const keys = [...new Set(source.match(/kb_[A-Za-z_0-9]+/g))];
  for (const key of keys) expect(appendix, key).toContain(key);
  for (const key of ['kb_fsrs_zh', 'kb_fsrs_vi', 'kb_revlog_YYYY-MM', 'kb_legacyFsrs', 'kb_pairs_dir'])
    expect(appendix).toContain(key);
});
