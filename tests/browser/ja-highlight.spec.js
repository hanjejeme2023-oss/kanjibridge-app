// D91/D92: the Japanese example translation highlights the part for the target word, on cards and in the false-friend views.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openApp, model, nav } from './lib/i18n.js';
import { splitJa } from '../../src/app/lib/ja-mark.js';
import { ffExampleRow } from '../../src/app/lib/ff.js';
import { newCardOrder, configure } from '../../src/app/srs/context.js';

const spans = new Map(JSON.parse(readFileSync('src/app/data/example-ja-spans.json', 'utf8')).map((entry) => [entry.key, entry]));
const entryOf = (x) => spans.get(`${x.wordId}:${x.lang}:${x.use}`);
configure({ order: model.SRS_ORDER, hasExample: (id, lang) => model.EXAMPLES.has(`${id}:${lang}:card`), custom: () => [] });

// Checks one rendered translation against its data entry.
async function expectHighlight(example, x) {
  const translation = example.locator('.translation');
  await expect(translation).toHaveText(x.translation);
  const parts = splitJa(x.translation, entryOf(x));
  const mark = translation.locator('mark');
  if (!parts) return expect(mark).toHaveCount(0);
  await expect(mark).toHaveText(parts[1]);
  expect(await translation.evaluate((el) => el.querySelector('mark').previousSibling?.textContent ?? ''), 'position').toBe(parts[0]);
  const look = (el) => { const s = getComputedStyle(el); return [s.backgroundColor, s.color, s.borderRadius, s.padding]; };
  expect(await mark.evaluate(look), 'same style as the source highlight').toEqual(await example.locator('mark:not([data-ja])').evaluate(look));
}
const expectNoOverflow = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

async function openTile(page, id) {
  const tile = page.locator(`#fflist .tile[data-w="${id}"]`);
  await expect(async () => {
    if (!await tile.count()) await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    expect(await tile.count()).toBe(1);
  }).toPass();
  await tile.click();
  return tile;
}

for (const width of [375, 390, 768, 1280]) {
  const viewport = { width, height: 800 };

  for (const lang of ['vi', 'zh']) {
    test(`card back (${lang}) at ${width}px`, async ({ browser }) => {
      const app = await openApp(browser, { viewport, storage: { kb_target: JSON.stringify(lang) } });
      const { page } = app;
      try {
        const id = newCardOrder(lang)[0];
        await expect(page.locator('#cardbox .stage')).toHaveAttribute('data-card', `${id}:${lang}:r`);
        await page.locator(`#g${lang}`).press('Enter');
        await expectHighlight(page.locator('#cardbox .example'), model.EXAMPLES.get(`${id}:${lang}:card`));
        await expectNoOverflow(page);
      } finally { await app.close(); }
    });
  }

  test(`false friends list and flashcard at ${width}px`, async ({ browser }) => {
    const app = await openApp(browser, { viewport });
    const { page } = app;
    try {
      await nav(page, 'ff');
      const id = await page.locator('#fflist .tile').first().getAttribute('data-w');
      const examples = (await openTile(page, id)).locator('.example');
      const rows = ['zh', 'vi'].map((lang) => ffExampleRow(model.EXAMPLES, id, lang)).filter(Boolean);
      await expect(examples).toHaveCount(rows.length);
      for (const [index, x] of rows.entries()) await expectHighlight(examples.nth(index), x);
      await expectNoOverflow(page);

      await page.locator('#ffmode [data-m="cards"]').click();
      await page.locator('#ffstart').click();
      await page.locator('[data-ff-card]').click();
      const back = page.locator('#fflist .example');
      await expect(back).toHaveCount(1);
      const source = await back.locator('mark:not([data-ja])').evaluate((el) => el.parentElement.textContent);
      await expectHighlight(back, [...model.EXAMPLES.values()].find((x) => x.sentence === source));
      await expectNoOverflow(page);
    } finally { await app.close(); }
  });
}

test('an exception shows its translation without a highlight', async ({ browser }) => {
  const exception = [...spans.values()].find((entry) => entry.none && entry.key.endsWith(':zh:ff')
    && model.FF_BY_ID.has(entry.key.split(':')[0]));
  const x = model.EXAMPLES.get(exception.key);
  const app = await openApp(browser);
  const { page } = app;
  try {
    await nav(page, 'ff');
    const tile = await openTile(page, x.wordId);
    await expectHighlight(tile.locator('.example').first(), x);
  } finally { await app.close(); }
});
