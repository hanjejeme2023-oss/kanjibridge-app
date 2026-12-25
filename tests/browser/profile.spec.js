// D118: the profile panel, and study screens that fit without scrolling.
import { test, expect } from '@playwright/test';
import { fakeServer } from '../unit/sync/helpers.js';
import { openSyncApp, grade } from './lib/sync.js';

const opened = [];
const open = async (...args) => { const app = await openSyncApp(...args); opened.push(app); return app; };
test.afterEach(async () => { for (const app of opened.splice(0)) await app.close(); });
const insideScreen = (page, selector) => page.locator(selector).last().evaluate(el => {
  const box = el.getBoundingClientRect(), nav = document.querySelector('#nav').getBoundingClientRect();
  return box.top >= 0 && box.bottom <= (innerWidth <= 760 ? nav.top : innerHeight) + 1;
});

test('signed out: the header and the panel both say so, and login says that it worked', async ({ browser }) => {
  const app = await open(browser, fakeServer(), { user: null }), page = app.page;
  await expect(page.locator('#sync-login')).toBeVisible();
  await expect(page.locator('#sync-account')).not.toHaveAttribute('data-signed');
  await expect(page.locator('#sync-account svg')).toBeVisible();
  await expect(page.locator('#sync-account')).toHaveText('');
  await page.locator('#sync-account').click();
  await expect(page.locator('#sync-menu')).toContainText('ログインしていません');
  await page.locator('#profile-login').click();
  await expect(page.locator('#toast')).toHaveText('a でログインしました。');
  await expect(page.locator('#sync-account')).toHaveText('A');
  await expect(page.locator('#sync-account')).toHaveAttribute('data-signed', 'synced');
  await page.locator('#sync-account').click();
  await expect(page.locator('#sync-menu')).toContainText('a@example.test');
  await expect(page.locator('#profile-login')).toBeHidden();
});

test('the panel shows the learner\'s numbers and does not touch an open card', async ({ browser }) => {
  const app = await open(browser, fakeServer()), page = app.page;
  await grade(page, 4); await app.sync();
  await page.locator('#gvi').fill('abc');
  const before = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
  await page.locator('#sync-account').click();
  await expect(page.locator('.pf-tile').nth(0)).toContainText('1日');
  await expect(page.locator('.pf-tile').nth(1)).toContainText('1回');
  await expect(page.locator('.pf-day.now small')).toHaveText('1');
  await expect(page.locator('.pf-lang').first()).toContainText('学習中 1');
  await page.locator('#profile-close').click();
  await expect(page.locator('#sync-menu')).toBeHidden();
  await expect(page.locator('#sync-account')).toBeFocused();
  await expect(page.locator('#gvi')).toHaveValue('abc');
  expect(await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()))).toBe(before);
});

for (const [width, height] of [[390, 664], [375, 553], [1280, 720]])
test(`${width}x${height}: answering and grading need no scrolling`, async ({ browser }) => {
  const app = await open(browser, fakeServer(), { width }), page = app.page;
  await page.setViewportSize({ width, height });
  for (let i = 0; i < 6; i++) {
    expect(await insideScreen(page, '#flip'), `card ${i}: answer button`).toBe(true);
    await page.locator('#flip').click();
    expect(await insideScreen(page, '#cardbox .rate button'), `card ${i}: grade buttons`).toBe(true);
    await page.locator('#cardbox [data-r="3"]').click();
    expect(await page.evaluate(() => scrollY), `card ${i}: nothing scrolled`).toBe(0);
  }
});

test('phone: every tab is on the screen, and the card settings open with one button', async ({ browser }) => {
  const app = await open(browser, fakeServer(), { width: 375 }), page = app.page;
  for (const button of await page.locator('#nav button').all()) {
    const box = await button.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(375);
  }
  await expect(page.locator('#srssettings')).toBeHidden();
  await page.locator('#toolbar-more').click();
  await expect(page.locator('#srssettings')).toBeVisible();
  await expect(page.locator('#autoplay')).toBeVisible();
  await page.locator('#toolbar-more').click();
  await expect(page.locator('#srssettings')).toBeHidden();
});
