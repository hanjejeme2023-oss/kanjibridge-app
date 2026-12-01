import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { DEFAULT_LOCALE, readLocales } from '../../vite/i18n-html.js';
import { describe, expect, it } from 'vitest';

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

  it('builds each locale overview with all five sized PNGs', () => {
    for (const code of Object.keys(readLocales())) {
      const page = code === DEFAULT_LOCALE ? 'dist/index.html' : 'dist/' + code + '/index.html';
      expect(existsSync(page), page).toBe(true);
      const directory = 'dist/overview/' + code + '/';
      const names = ['cards.png', 'ff.png', 'glyph.png', 'read.png', 'rules.png'];
      expect(readdirSync(directory).sort(), directory).toEqual(names);
      for (const name of names) {
        const png = readFileSync(directory + name);
        expect(png.subarray(0, 8).toString('hex'), name).toBe('89504e470d0a1a0a');
        expect([png.readUInt32BE(16), png.readUInt32BE(20)], name).toEqual([1280, 800]);
        expect(png.length, directory + name).toBeLessThanOrEqual(400_000);
      }
    }
  });

  it('prefills the app in English and bundles all locales', () => {
    const html = readFileSync('dist/app/index.html', 'utf8');
    expect(html).toMatch(/<html lang="en">/);
    expect(html).toContain('data-i18n');
    expect(html).toContain('<link rel="preload" href="/app/data.js" as="script">');
    expect(html).not.toMatch(/<script[^>]+src="(?:\/app\/)?data\.js"/);
    const files = buildFiles('dist/assets').filter(file => file.endsWith('.js'));
    expect(files.length).toBeGreaterThan(0);
    const buffers = files.map(file => readFileSync(file));
    const script = Buffer.concat(buffers);
    const source = script.toString('utf8');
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
      expect(readFileSync(file, 'utf8'), `${file}: secret scan`).not.toMatch(/service_role|sb_secret_|-----BEGIN/);
    }
  });
});
