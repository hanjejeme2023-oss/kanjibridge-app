import { mkdirSync, statSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { catalogs, jsonStorage, model, nav, openApp, prepareState, quiet, views } from '../../tests/browser/lib/i18n.js';

// Open note 29(b), architect answer 2026-11-30: capture setup only, for every shot.
async function settleCapture(page) {
  return page.evaluate(async () => {
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    let previous = '', stableFrames = 0, metrics;
    while (stableFrames < 10) {
      await frame();
      // Chunked rows can introduce more font subsets after the initial fonts.ready.
      await document.fonts.ready;
      await Promise.allSettled(document.getAnimations()
        .filter(animation => animation.playState === 'running' || animation.pending)
        .map(animation => animation.finished));
      const section = document.querySelector('main > section:not(.hidden)');
      metrics = {
        height: document.documentElement.scrollHeight,
        rows: section.querySelectorAll('.grow, .tile, tr').length,
        elements: section.querySelectorAll('*').length,
        x: scrollX, y: scrollY,
      };
      const current = JSON.stringify(metrics);
      stableFrames = current === previous && document.fonts.status === 'loaded' ? stableFrames + 1 : 0;
      previous = current;
    }
    return metrics;
  });
}

const scenes = { rules: 'rules-answered', ff: 'ff-open', read: 'read-selected' };

for (const code of Object.keys(catalogs)) for (const view of views) {
  test('overview screenshot ' + code + '/' + view, async ({ browser }) => {
    test.skip(code !== 'ja', 'D71: Japanese-only UI');
    const storage = jsonStorage(view === 'cards' ? { kb_lang: code, kb_target: 'both' } : { kb_lang: code });
    const app = await openApp(browser, { storage, network: true });
    const { page } = app;
    try {
      await page.emulateMedia({ reducedMotion: 'reduce' });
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
      await settleCapture(page);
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
      const capture = await settleCapture(page);
      console.log('capture ' + code + '/' + view + ' ' + JSON.stringify(capture));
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
