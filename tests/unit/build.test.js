import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { readLocales } from '../../vite/i18n-html.js';
import { describe, expect, it } from 'vitest';

// The SDK validates the secret-key *prefix* as a literal. Any nonempty key still fails the scan.
const secretText = text => text.replace(/startsWith\((["'`])sb_secret_\1\)/g, 'startsWith(prefix)');
const secrets = /service_role|sb_secret_|-----BEGIN/;

it('secret scan permits only the SDK prefix comparison, and still rejects a nonempty key', () => {
  expect(secretText('key.startsWith(`sb_secret_`)')).not.toMatch(secrets);
  expect(secretText('const key="sb_secret_example"')).toMatch(secrets);
});

const hash = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

function buildFiles(directory = 'dist') {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? buildFiles(file) : [file];
  });
}

describe('production build', () => {
  it('contains no unfilled placeholders in any built HTML file', () => {
    expect(existsSync('dist'), 'dist/ is missing; run npm run build first').toBe(true);
    const html = buildFiles().filter((file) => path.extname(file) === '.html');
    expect(html).toContain(path.join('dist', 'index.html'));
    expect(html).toContain(path.join('dist', 'app', 'index.html'));
    for (const file of html) {
      expect(readFileSync(file, 'utf8'), file + ': unresolved template marker').not.toMatch(/\{\{|<!--@/);
    }
  });

  it('serves identical Japanese HTML at the root and both legacy overview paths', () => {
    for (const code of ['', 'ja', 'ko']) {
      const page = !code ? 'dist/index.html' : 'dist/' + code + '/index.html';
      expect(readFileSync(page, 'utf8')).toContain('<html lang="ja">');
      expect(readFileSync(page, 'utf8')).toEqual(readFileSync('dist/index.html', 'utf8'));
    }
  });

  it('ships all five Japanese overview images', () => {
    const directory = 'dist/overview/ja/';
    const names = ['cards.png', 'ff.png', 'glyph.png', 'read.png', 'rules.png'];
    expect(readdirSync(directory).sort(), directory).toEqual(names);
    for (const name of names) {
      const png = readFileSync(directory + name);
      expect(png.subarray(0, 8).toString('hex'), name).toBe('89504e470d0a1a0a');
      expect([png.readUInt32BE(16), png.readUInt32BE(20)], name).toEqual([1280, 800]);
      expect(png.length, directory + name).toBeLessThanOrEqual(400_000);
    }
  });

  it('prefills the app in Japanese and bundles all locales', () => {
    const html = readFileSync('dist/app/index.html', 'utf8');
    expect(html).toMatch(/<html lang="ja">/);
    expect(html).toContain('data-i18n');
    expect(html).toContain('<link rel="preload" href="/app/data.js" as="script">');
    expect(html).not.toMatch(/<script[^>]+src="(?:\/app\/)?data\.js"/);
    const files = buildFiles('dist/assets').filter(file => file.endsWith('.js'));
    expect(files.length).toBeGreaterThan(0);
    const buffers = files.map(file => readFileSync(file));
    const script = Buffer.concat(buffers);
    const source = script.toString('utf8');
    expect(source).not.toContain('__KB_SYNC_TEST__');
    expect(source).not.toContain('__KB_BACKEND_CALL__');
    for (const messages of Object.values(readLocales())) {
      expect(source).toContain(messages['meta.native_name']);
    }
    process.stdout.write('Built app JavaScript: ' + script.length + ' bytes\n');
  });

  it('contains the complete pinned app without secrets', () => {
    expect(existsSync('dist'), 'dist/ is missing; run npm run build first').toBe(true);
    expect(hash('dist/app/data.js')).toBe('3eb99e245782a1aae7e76144bd656be9648c7b075441b70f2e1a6f7f0eb84af9');
    expect(readdirSync('dist/app/licenses', { withFileTypes: true }).filter((entry) => entry.isFile())).toHaveLength(11);
    for (const file of buildFiles()) {
      expect(secretText(readFileSync(file, 'utf8')), `${file}: secret scan`).not.toMatch(secrets);
    }
  });
});
