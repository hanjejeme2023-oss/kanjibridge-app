import { mkdirSync, statSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { catalogs, jsonStorage, model, nav, openApp, prepareState, quiet, views } from '../../tests/browser/lib/i18n.js';

const scenes = { rules: 'rules-answered', ff: 'ff-open', read: 'read-selected' };

for (const code of Object.keys(catalogs)) for (const view of views) {
  test('overview screenshot ' + code + '/' + view, async ({ browser }) => {
    const storage = jsonStorage(view === 'cards' ? { kb_lang: code, kb_target: 'both' } : { kb_lang: code });
    const app = await openApp(browser, { storage, network: true });
    const { page } = app;
    try {
      if (view === 'cards') {
        await page.locator('#gvi').fill(model.WORDS[0].v);
        await page.locator('#flip').click();
      } else if (scenes[view]) {
        await prepareState(page, scenes[view]);
      } else {
        await nav(page, view);
      }
      await expect(page.locator('html')).toHaveAttribute('lang', code);
      await page.evaluate(() => document.fonts.ready);
      await quiet(page);
      if (view === 'read') {
        await page.locator('#passage').evaluate(passage => {
          window.scrollTo(0, passage.getBoundingClientRect().top + scrollY - 76);
        });
        await expect(page.locator('#passage')).toBeInViewport();
        await expect(page.locator('.sheet')).toBeInViewport();
      } else {
        await page.evaluate(() => window.scrollTo(0, 0));
      }
      await page.mouse.move(0, 0);
      const directory = 'public/overview/' + code;
      mkdirSync(directory, { recursive: true });
      const file = directory + '/' + view + '.png';
      await page.screenshot({ path: file, animations: 'disabled', caret: 'hide' });
      const bytes = statSync(file).size;
      console.log(file + ' ' + bytes + ' bytes');
      expect(bytes, file + ' screenshot size').toBeLessThanOrEqual(400_000);
    } finally {
      await app.close();
    }
  });
}
