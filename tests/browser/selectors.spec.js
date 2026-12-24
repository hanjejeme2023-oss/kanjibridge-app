// D112: selectors that wrap keep every item inside the grey area; ミュート stays on one line.
import { test, expect } from '@playwright/test';
import { openApp } from './lib/i18n.js';

// Every point of the item's pill outline lies inside the container's rounded rectangle.
const outside = locator => locator.evaluate(box => {
  const outer = box.getBoundingClientRect(), R = parseFloat(getComputedStyle(box).borderTopLeftRadius);
  const radius = Math.min(R, outer.width / 2, outer.height / 2);
  const inside = (x, y) => {
    const dx = Math.max(outer.left + radius - x, 0, x - (outer.right - radius));
    const dy = Math.max(outer.top + radius - y, 0, y - (outer.bottom - radius));
    return x >= outer.left - .5 && x <= outer.right + .5 && y >= outer.top - .5 && y <= outer.bottom + .5 && Math.hypot(dx, dy) <= radius + .5;
  };
  return [...box.children].filter(item => {
    const r = item.getBoundingClientRect(), c = Math.min(r.width, r.height) / 2;
    return [[r.left + c, r.top + c, 180, 270], [r.right - c, r.top + c, 270, 360],
      [r.right - c, r.bottom - c, 0, 90], [r.left + c, r.bottom - c, 90, 180]].some(([x, y, from, to]) => {
      for (let a = from; a <= to; a += 15) if (!inside(x + c * Math.cos(a * Math.PI / 180), y + c * Math.sin(a * Math.PI / 180))) return true;
      return false;
    });
  }).map(item => item.textContent);
});
const boxes = locator => locator.evaluate(box => [...box.children].map(item => {
  const r = item.getBoundingClientRect();
  return { x: Math.round(r.x), width: Math.round(r.width * 10) / 10, height: r.height, text: item.textContent, fits: item.scrollWidth <= item.clientWidth };
}));
const fitsPage = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const oneLine = async page => {
  const mute = await page.locator('#mute').evaluate(el => {
    const range = document.createRange(), text = [...el.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
    range.selectNodeContents(text); return range.getClientRects().length;
  });
  expect(mute, 'ミュート on one line').toBe(1);
};

for (const width of [375, 390, 768, 1280]) test(`wrapped selectors at ${width}px`, async ({ browser }) => {
  const app = await openApp(browser, { code: 'ja', viewport: { width, height: 844 } }), page = app.page;
  try {
    await oneLine(page);
    for (const view of ['cards', 'rules', 'ff', 'read', 'glyph']) {
      await page.locator(`#nav button[data-v="${view}"]`).click();   // every tab stays reachable
      await expect(page.locator(`#v-${view}`)).toBeVisible();
      expect(await fitsPage(page), `${view}: no horizontal overflow`).toBe(true);
    }
    await page.locator('#nav button[data-v="read"]').click();
    const picker = page.locator('#psel'), plain = await boxes(picker);
    expect(await outside(picker), 'passage picker').toEqual([]);
    expect(new Set(plain.map(b => b.width)).size, 'equal columns').toBe(1);
    const columns = [...new Set(plain.map(b => b.x))];
    expect(plain.map(b => b.x), 'numbers line up in every row').toEqual(plain.map((_, i) => columns[i % columns.length]));
    expect(Math.min(...plain.map(b => b.height)), 'as tall as before (32.8px)').toBeGreaterThanOrEqual(32.7);
    // The ✓ of finished texts fits and changes no column.
    await page.evaluate(ids => localStorage.setItem('kb_read', JSON.stringify(ids)),
      await page.locator('#psel button').evaluateAll(all => all.map(b => b.dataset.p)));
    await page.reload(); await page.locator('#nav button[data-v="read"]').click();
    const checked = await boxes(picker);
    expect(checked.filter(b => b.text.includes('✓')).length).toBeGreaterThan(70);
    expect(checked.map(b => [b.x, b.width, b.fits])).toEqual(plain.map(b => [b.x, b.width, true]));
    await page.locator('#nav button[data-v="glyph"]').click();
    await page.locator('#gmode [data-g="quiz"]').click();
    const filter = page.locator('#gfilter');
    for (const value of ['all', 'wrong']) {
      await page.locator(`#gfilter [data-p="${value}"]`).click();
      expect(await outside(filter), 'glyph filter').toEqual([]);
    }
    const items = await boxes(filter);
    expect(items.filter(b => !b.fits || b.height > 34).map(b => b.text), 'no cut or wrapped text').toEqual([]);
    expect(await fitsPage(page)).toBe(true);
    // One-row selectors keep the pill.
    expect(await page.locator('#gmode').evaluate(el => getComputedStyle(el).borderTopLeftRadius)).toBe('999px');
    await oneLine(page);
    await page.locator('#gfilter [data-p="all"]').focus(); await page.keyboard.press('Tab');
    expect(await page.locator('#gfilter [data-p="diff"]').evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid');
  } finally { await app.close(); }
});
