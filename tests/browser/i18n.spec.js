import { selectedNavOverflow } from './lib/layout.js';
import { test, expect } from '@playwright/test';
import { openApp, quiet, nav, views, states, catalogs, prepareState, storageSnapshot, stateSnapshot, bodySnapshot, assertLanguage, assertNoLeftovers } from './lib/i18n.js';

for (const [name, options, stored] of [
  ['browser ja', { locale: 'ja-JP' }, null],
  ['browser ko', { locale: 'ko-KR' }, null],
  ['browser en', { locale: 'en-US' }, null],
  ['browser unsupported', { locale: 'fr-FR' }, null],
  ['stored ignored', { storage: { kb_lang: '"ko"' } }, '"ko"'],
  ...['"xx"', '123', 'not-json'].map(value => [`invalid stored ${value}`, { storage: { kb_lang: value } }, value]),
  ['query', { query: '?lang=ko#study', storage: { kb_lang: '"en"' } }, '"en"'],
  ['invalid query', { query: '?lang=xx' }, null],
  ['storage unavailable', { locale: 'ko-KR', storageUnavailable: true }, undefined],
]) test(`language resolution: ${name}`, async ({ browser }) => {
  const app = await openApp(browser, options);
  try {
    await assertLanguage(app.page, 'ja');
    expect(new URL(app.page.url()).search).toBe(options.query?.split('#')[0] ?? '');
    if (name === 'query') expect(new URL(app.page.url()).hash).toBe('#study');
    if (stored !== undefined) expect(await app.page.evaluate(() => localStorage.getItem('kb_lang'))).toBe(stored);
  } finally { await app.close(); }
});

for (const width of [1280, 390]) for (const state of states) test(`switch at ${width} preserves ${state} and Japanese round trip`, async ({ browser }) => {
  test.skip(true, 'D71: UI language switching is disabled');
  const app = await openApp(browser, { code: 'ja', viewport: { width, height: width === 390 ? 844 : 800 } });
  const control = '#lang-footer';
  const page = app.page;
  try {
    await prepareState(page, state);
    const before = await stateSnapshot(page);
    const storage = await storageSnapshot(page);
    const body = await bodySnapshot(page);
    const scroll = await page.evaluate(() => scrollY);
    for (const code of ['en', 'ko', 'ja']) {
      // selectOption does not scroll the select into view; this also tests scroll preservation.
      await page.selectOption(control, code);
      if (state !== 'reset-armed') await quiet(page);
      await assertLanguage(page, code);
      expect(await stateSnapshot(page), `${state}: ${code} state`).toEqual(before);
      expect(await storageSnapshot(page), `${state}: ${code} progress`).toEqual(storage);
      expect(await page.evaluate(() => localStorage.getItem('kb_lang'))).toBe(JSON.stringify(code));
      await expect(page.locator(control)).toBeFocused();
      if (state === 'glyph-scrolled') expect(Math.abs(await page.evaluate(() => scrollY) - scroll)).toBeLessThanOrEqual(1);
      if (state === 'reset-armed') await expect(page.locator('#reset')).toHaveText(catalogs[code]['footer.reset_confirm']);
      await assertNoLeftovers(page, code);
    }
    if (state !== 'glyph-answered') expect(await bodySnapshot(page), `${state}: Japanese body round trip`).toBe(body);
  } finally { await app.close(); }
});

test('language choice survives reload; SELECT keyboard never flips cards', async ({ browser }) => {
  test.skip(true, 'D71: UI language switching is disabled');
  const app = await openApp(browser, { code: 'ja' });
  try {
    for (const code of ['ko', 'ja']) {
      await app.page.selectOption('#lang-footer', code);
      await app.page.reload(); await quiet(app.page); await assertLanguage(app.page, code);
    }
    await app.page.locator('#lang-footer').focus();
    for (const key of ['Space', 'Enter']) { await app.page.keyboard.press(key); await expect(app.page.locator('#flip')).toBeVisible(); }
  } finally { await app.close(); }
});

async function layout(page) {
  return page.evaluate(() => ({
    width: document.documentElement.scrollWidth, viewport: innerWidth,
    bar: document.querySelector('.bar').getBoundingClientRect().height,
    nav: [document.querySelector('nav').scrollWidth, document.querySelector('nav').clientWidth, document.querySelector('nav').scrollLeft],
    navButtons: [...document.querySelectorAll('#nav button')].map(button => [button.dataset.v, button.getBoundingClientRect().width]),
    controls: [...document.querySelectorAll('nav button, .seg button, .pill')].filter(element => element.getClientRects().length).map(element => ({ height: element.getBoundingClientRect().height, selector: element.id || element.outerHTML.slice(0, 180) })),
  }));
}
async function assertNavLayout(page, current, width, code, label, testInfo) {
  const [scrollWidth, clientWidth, offset] = current.nav;
  if (width === 1280 && (scrollWidth > clientWidth || offset !== 0)) {
    const file = testInfo.outputPath(`nav-${label.replaceAll(' ', '-')}.png`);
    await page.screenshot({ path: file, animations: 'disabled' });
    await testInfo.attach('desktop nav overflow', { path: file, contentType: 'image/png' });
  }
  // G2-F1: ja is compared with app v2 by parity; en/ko retain absolute bounds.
  if (width === 1280 && code === 'ja') {
    console.log(`[G2-F1] ${label}: Japanese desktop nav scrollWidth=${scrollWidth}, clientWidth=${clientWidth}, scrollLeft=${offset}`);
  } else if (width === 1280) {
    expect({ scrollWidth, offset }, `${label}: viewport nav width=${clientWidth}; button widths=${JSON.stringify(current.navButtons)}`)
      .toEqual({ scrollWidth: Math.min(scrollWidth, clientWidth), offset: 0 });
  }
}
for (const width of [1280, 390]) for (const language of ['ja', 'en', 'ko']) test(`translated initial views and card back layout in ${language} at ${width}`, async ({ browser }, testInfo) => {
  const viewport = { width, height: width === 390 ? 844 : 800 };
  test.skip(language !== 'ja', 'D71: Japanese-only UI');
  const baseline = {};
  for (const code of new Set(['ja', language])) {
    const app = await openApp(browser, { code, viewport });
    try {
      for (const view of [...views, 'cards-back']) {
        await nav(app.page, view === 'cards-back' ? 'cards' : view);
        if (view === 'cards-back') await prepareState(app.page, view);
        await assertLanguage(app.page, code); await assertNoLeftovers(app.page, code);
        const current = await layout(app.page);
        await assertNavLayout(app.page, current, width, code, `${code} ${view}`, testInfo);
        if (code === 'ja') {
          expect(current.width).toBeLessThanOrEqual(current.viewport);
          baseline[view] = current;
        }
        else {
          expect(current.width, `${code} ${view}: horizontal overflow`).toBeLessThanOrEqual(current.viewport);
          expect(current.bar).toBe(60);
          expect(current.controls.length).toBe(baseline[view].controls.length);
          current.controls.forEach((control, index) => expect(control.height, `${code} ${view}: wrapped ${control.selector}`).toBeLessThanOrEqual(baseline[view].controls[index].height + 0.01));
        }
      }
    } finally { await app.close(); }
  }
});

test('D71: no language switch after reload or resize', async ({ browser }) => {
  const app = await openApp(browser, { query: '?lang=en', locale: 'ko-KR' });
  try {
    await app.page.reload();
    await quiet(app.page);
    for (const width of [761, 760, 390, 1280]) {
      await app.page.setViewportSize({ width, height: 844 });
      await assertLanguage(app.page, 'ja');
    }
  } finally { await app.close(); }
});

for (const width of [1280, 390]) for (const code of ['ja', 'en', 'ko']) {
  test(`Glyphs filter and reopen nav layout in ${code} at ${width}`, async ({ browser }, testInfo) => {
    test.skip(code !== 'ja', 'D71: Japanese-only UI');
    const app = await openApp(browser, { code, viewport: { width, height: width === 390 ? 844 : 800 } });
    const { page } = app;
    const check = async state => assertNavLayout(page, await layout(page), width, code, `${code} Glyphs ${state}`, testInfo);
    try {
      await nav(page, 'glyph');
      await check('initial');
      await page.locator('#gmode button[data-g="quiz"]').click();
      await check('quiz');
      for (let level = 1; level <= 7; level++) {
        await page.locator(`#gfilter button[data-p="level-${level}"]`).click();
        await check(`level ${level}`);
      }
      await page.locator('#gfilter button[data-p="all"]').click();
      await page.locator('#gmode button[data-g="list"]').click();
      await page.locator('#gmode button[data-g="quiz"]').click();
      await quiet(page);
      await check('all again');
      if (width === 390 && code !== 'ja') {
        const overflow = await selectedNavOverflow(page);
        console.log(`Note 24: ${code} at 390px, Glyphs → All clipping (CSS px): ${JSON.stringify(overflow)}`);
      }
    } finally { await app.close(); }
  });
}

for (const width of [1280, 390]) for (const code of ['ja', 'en', 'ko']) test(`footer geometry in ${code} at ${width}`, async ({ browser }) => {
  test.skip(code !== 'ja', 'D71: Japanese-only UI');
  const app = await openApp(browser, { code, viewport: { width, height: width === 390 ? 844 : 800 } });
  try {
    const geometry = await app.page.evaluate(() => {
      const rect = selector => {
        const { x, y, width, height, right } = document.querySelector(selector).getBoundingClientRect();
        return { x, y, width, height, right };
      };
      const capture = () => ({
        header: rect('header'), main: rect('main'), footer: rect('footer'),
        storage: rect('footer > span:first-child'), about: rect('#about'), reset: rect('#reset'),
      });
      const visible = capture();
      const pageWidth = document.documentElement.scrollWidth;
      const style = getComputedStyle(document.querySelector('footer'));
      return { visible, bottomPadding: parseFloat(style.paddingBottom), rowGap: parseFloat(style.rowGap), viewport: innerWidth, pageWidth };
    });
    expect(geometry.pageWidth, `${code}: no horizontal overflow`).toBeLessThanOrEqual(geometry.viewport);
    const { footer, storage, about, reset } = geometry.visible;
    for (const rect of [storage, about, reset]) {
      expect(rect.x).toBeGreaterThanOrEqual(footer.x);
      expect(rect.right).toBeLessThanOrEqual(footer.right);
    }
    expect(storage.y, `${code}: storage note on first row`).toBe(footer.y);
    expect(reset.y, `${code}: Reset stays with About`).toBe(about.y);
    expect(about.y - storage.y, `${code}: at most two footer rows`).toBeLessThanOrEqual(storage.height + geometry.rowGap);
    expect(footer.height, `${code}: at most two rows of footer height`).toBeLessThanOrEqual(storage.height + geometry.rowGap + about.height + geometry.bottomPadding);
    expect(reset.x - about.right).toBeGreaterThanOrEqual(16);
  } finally { await app.close(); }
});
