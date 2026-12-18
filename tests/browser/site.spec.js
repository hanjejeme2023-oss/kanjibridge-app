import { expect, test } from '@playwright/test';
import { SITE_ORIGIN } from '../../vite.config.js';
import { overviewPath, readLocales } from '../../vite/i18n-html.js';

import { PREVIEW_ORIGIN } from './lib/ports.js';

const host = PREVIEW_ORIGIN;
const catalogs = readLocales();
const views = ['cards', 'rules', 'ff', 'read', 'glyph'];
const notices = ['/app/NOTICE.md', '/app/LICENSE-DATA', '/app/DATA-LICENSE.md'];

test.use({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });

for (const [code, messages] of Object.entries(catalogs)) {
  test('static overview in ' + code, async ({ page, request }) => {
    const errors = [];
    const outside = [];
    page.on('pageerror', error => errors.push(String(error)));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('request', req => { if (new URL(req.url()).origin !== host) outside.push(req.url()); });
    const path = overviewPath(code);
    expect((await page.goto(host + path)).status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', code);
    await expect(page).toHaveTitle(messages['overview.page_title']);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', messages['overview.meta_description']);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText(messages['app.title']);
    await expect(page.getByRole('link', { name: messages['overview.start'], exact: true })).toHaveAttribute('href', '/app/?lang=' + code);
    await expect(page.locator('script')).toHaveCount(0);

    await expect(page.locator('figure')).toHaveCount(views.length);
    for (const [index, view] of views.entries()) {
      const img = page.locator('figure img').nth(index);
      const path = '/overview/' + code + '/' + view + '.png';
      await expect(img).toHaveAttribute('src', path);
      await expect(img).toHaveAttribute('alt', messages['overview.shot_alt'].replace('{view}', messages['nav.' + view]));
      await expect(img).toHaveAttribute('loading', index === 0 ? 'eager' : 'lazy');
      const image = await request.get(host + path);
      expect(image.status(), path).toBe(200);
      expect(image.headers()['content-type'], path).toMatch(/^image\/png\b/);
    }

    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', SITE_ORIGIN + path);
    await expect(page.locator('link[rel="alternate"]')).toHaveCount(Object.keys(catalogs).length + 1);
    await expect(page.locator('.o-langs a')).toHaveCount(Object.keys(catalogs).length);
    await expect(page.locator('.o-langs [aria-current="page"]')).toHaveCount(1);
    for (const [language, catalog] of Object.entries(catalogs)) {
      const localePath = overviewPath(language);
      const link = page.locator('.o-langs a[hreflang="' + language + '"]');
      await expect(link).toHaveAttribute('lang', language);
      await expect(link).toHaveAttribute('href', localePath);
      await expect(link).toHaveText(catalog['meta.native_name']);
      if (language === code) await expect(link).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('link[rel="alternate"][hreflang="' + language + '"]')).toHaveAttribute('href', SITE_ORIGIN + localePath);
    }
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute('href', SITE_ORIGIN + '/');

    if (code === 'ja') await expect(page.locator('.content-note')).toHaveCount(0);
    else await expect(page.locator('.o-hero .content-note')).toHaveText(messages['notice.content_ja']);
    await expect(page.locator('body')).not.toContainText(/\bsign[ -]in\b|ログイン|サインイン|로그인/i);
    await expect(page.locator('.o-data p[lang="en"]')).toHaveText(messages['about.edrdg']);
    await expect(page.locator('.o-data')).toContainText(messages['about.ai_note']);
    await expect(page.locator('.o-privacy')).toContainText(messages['overview.privacy_text']);
    for (const url of notices) {
      await expect(page.locator('.o-data a[href="' + url + '"]')).toHaveCount(1);
      expect((await request.get(host + url)).status(), url).toBe(200);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
    expect(outside).toEqual([]);
  });
}

test('deployed app assets are present', async ({ request }) => {
  for (const path of ['/app/data.js', '/app/NOTICE.md', '/app/LICENSE-DATA', '/app/licenses/CC-BY-SA-4.0.txt']) {
    expect((await request.get(host + path)).status(), path).toBe(200);
  }
});
