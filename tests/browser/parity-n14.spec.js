// Stage 3 N14 (docs/STAGE3_SPEC.md §13.3) negative controls: the parity measuring setup may take away only the Japanese
// highlight marks and must put back exactly the original DOM. These reproduce the two PR #9 gate findings (G2).
import { expect, test } from '@playwright/test';
import { withCaptureSetup } from './lib/parity.js';

const FIXTURE = `<!doctype html><meta charset="utf-8">
<header><div id="nav"><button class="on">A</button></div></header>
<div id="topstat">0</div><div id="ffmode"><button data-m="cards">Learn</button></div><div id="count-cards">0</div>
<main></main>`;
const MARKED = '私は<mark data-ja="">趣味</mark>が多い。';

async function setup(page, context, translations) {
  const other = await context.newPage();
  for (const target of [other, page]) {
    await target.setContent(FIXTURE);
    await target.evaluate((html) => {
      document.querySelector('main').innerHTML = html
        .map(inner => `<div class="example"><p><mark>兴趣</mark></p><p class="translation">${inner}</p></div>`).join('');
    }, translations);
  }
  return [other, page];
}
const markup = page => page.evaluate(() => [...document.querySelectorAll('.example')].map(el => el.innerHTML));

test('N14 removes only the Japanese highlight; other elements stay measured', async ({ page, context }) => {
  const sentinel = '<span data-sentinel="" style="display:inline-block;width:40px;height:40px;background:red"></span>';
  const pages = await setup(page, context, [`${MARKED}${sentinel}<mark>別</mark>`]);
  const before = await markup(page);
  const during = await withCaptureSetup(pages, 'n14-sentinel', () => markup(page));
  expect(during).toEqual([`<p><mark>兴趣</mark></p><p class="translation">私は趣味が多い。${sentinel}<mark>別</mark></p>`]);
  expect(await markup(page)).toEqual(before);
});

test('N14 restores each mark into its own element, also after a plain translation with the same text', async ({ page, context }) => {
  const pages = await setup(page, context, ['私は趣味が多い。', MARKED, `<b>${MARKED}</b>`]);
  const before = await markup(page);
  await page.evaluate(() => { window.__nodes = [...document.querySelectorAll('main *')]; });
  await withCaptureSetup(pages, 'n14-duplicate', async () => {});
  expect(await markup(page)).toEqual(before);
  // the same nodes, not re-created copies
  expect(await page.evaluate(() => [...document.querySelectorAll('main *')].every((el, i) => el === window.__nodes[i]))).toBe(true);
});

test('N14 restores the DOM when the capture fails, with two marks next to each other', async ({ page, context }) => {
  const pages = await setup(page, context, ['<mark data-ja="">趣味</mark><mark data-ja="">多い</mark>。']);
  const before = await markup(page);
  await expect(withCaptureSetup(pages, 'n14-throw', async () => { throw new Error('capture failed'); })).rejects.toThrow('capture failed');
  expect(await markup(page)).toEqual(before);
});
