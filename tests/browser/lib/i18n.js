import { assertClickedNavVisible } from './layout.js';
import { expect } from '@playwright/test';
import fs from 'node:fs';
import vm from 'node:vm';
import { buildModel } from '../../../src/app/data/model.js';
import { isAbortedFontError } from './console-errors.js';
import { PREVIEW_ORIGIN } from './ports.js';

export const catalogs = Object.fromEntries(fs.readdirSync('src/i18n').filter(file => file.endsWith('.json')).sort().map(file => [file.slice(0, -5), JSON.parse(fs.readFileSync(`src/i18n/${file}`, 'utf8'))]));
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync('public/app/data.js', 'utf8'), sandbox);
export const model = buildModel(sandbox.window.KB_DATA);
export const views = ['cards', 'rules', 'ff', 'read', 'glyph'];
export const states = ['cards-front', 'cards-back', 'rules-answered', 'rules-test', 'ff-open', 'ff-back', 'read-selected', 'glyph-answered', 'glyph-scrolled', 'about', 'reset-armed'];
export const jsonStorage = values => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, JSON.stringify(value)]));

// Same clock, random algorithm, speech stub and offline font routing as parity.
// voicesAfter: the voices arrive that many ms after the load, with (default) or without the voiceschanged event.
export function init({ storage, storageUnavailable, failArchive, noVoices, voicesAfter, voicesEvent }) {
  let randomState = 20261124;
  window.__randomCalls = 0;
  Math.random = () => {
    window.__randomCalls++;
    randomState += 0x6D2B79F5;
    let value = randomState;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  window.__speech = [];
  let voicesReady = !voicesAfter;
  const voiceListeners = [];
  if (voicesAfter) addEventListener('load', () => setTimeout(() => { voicesReady = true; if (voicesEvent) voiceListeners.forEach((listener) => listener()); }, voicesAfter));
  class Utterance { constructor(text) { this.text = text; this.lang = ''; this.rate = 1; this.voice = null; } }
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: Utterance });
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
    getVoices: () => noVoices || !voicesReady ? [] : [{ name: 'Test zh', lang: 'zh-CN' }, { name: 'Test vi', lang: 'vi-VN' }],
    addEventListener: (type, listener) => { if (type === 'voiceschanged') voiceListeners.push(listener); }, cancel: () => {},
    speak: utterance => { window.__speech.push([utterance.text, utterance.lang, utterance.rate]); utterance.onend?.(); },
  } });
  if (storageUnavailable) {
    Storage.prototype.getItem = () => { throw new Error('storage unavailable'); };
    Storage.prototype.setItem = () => { throw new Error('storage unavailable'); };
  } else if (!sessionStorage.getItem('__seeded')) {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
    sessionStorage.setItem('__seeded', '1');
  }
  if (failArchive && !sessionStorage.getItem('__allowStorage')) {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key === 'kb_archive_fsrs') throw new DOMException('full', 'QuotaExceededError');
      return set.call(this, key, value);
    };
  }
}

export async function quiet(page) {
  await page.evaluate(() => new Promise((resolve, reject) => {
    let timer;
    const limit = setTimeout(() => { observer.disconnect(); reject(new Error('page did not become quiet')); }, 60_000);
    const finish = () => { observer.disconnect(); clearTimeout(limit); resolve(); };
    const observer = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(finish, 300); });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    timer = setTimeout(finish, 300);
  }));
}

export async function openApp(browser, { locale = 'ja-JP', code, storage = {}, storageUnavailable = false, failArchive = false, viewport = { width: 1280, height: 800 }, network = false, query, noVoices = false, voicesAfter = 0, voicesEvent = true } = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, locale, timezoneId: 'Asia/Tokyo', reducedMotion: 'reduce' });
  const record = { errors: [], pageErrors: [], requests: [], aborted: [] };
  try {
    await context.addInitScript(init, { storage, storageUnavailable, failArchive, noVoices, voicesAfter, voicesEvent });
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      record.requests.push(url.href);
      if (!network && url.hostname !== '127.0.0.1') { record.aborted.push(url.href); await route.abort(); }
      else await route.continue();
    });
    const page = await context.newPage();
    page.on('pageerror', error => record.pageErrors.push(String(error)));
    page.on('console', message => { if (message.type() === 'error' && !isAbortedFontError(message, record.aborted)) record.errors.push({ text: message.text(), url: message.location().url }); });
    await page.clock.setFixedTime(new Date('2026-11-24T10:00:00+09:00'));
    await page.goto(`${PREVIEW_ORIGIN}/app/${query ?? (code ? `?lang=${code}` : '')}`, { waitUntil: 'load' });
    await page.locator('#cardbox .stage, #cardbox .done, #storage-update-error').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await quiet(page);
    return { page, record, async close() { try {
      expect(record.pageErrors, 'page errors').toEqual([]);
      expect(record.errors, 'console errors').toEqual([]);
      expect(record.requests.filter(url => !['127.0.0.1', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(new URL(url).hostname)), 'unexpected hosts').toEqual([]);
    } finally { await context.close(); } } };
  } catch (error) { await context.close(); throw error; }
}

export async function nav(page, view) {
  await page.locator(`#nav [data-v="${view}"]`).click();
  await assertClickedNavVisible(page, view);
  await quiet(page);
}
export async function prepareState(page, state) {
  if (state === 'cards-back') { await page.locator('#gvi').fill(model.WORDS[0].v); await page.locator('#flip').click(); }
  if (state.startsWith('rules-')) {
    await nav(page, 'rules');
    if (state === 'rules-test') await page.locator('#ruletest').click();
    else {
      const han = await page.locator('.qcard .giant').textContent();
      const answer = model.RULES.find(rule => rule.id === 'k').ex.find(row => row[0] === han)[3];
      await page.locator('.opts button').filter({ hasText: answer }).click();
    }
  }
  if (state.startsWith('ff-')) {
    await nav(page, 'ff');
    if (state === 'ff-open') await page.locator('#fflist .tile').first().click();
    else { await page.locator('#ffmode [data-m="cards"]').click(); await page.locator('#ffstart').click(); await page.locator('[data-ff-card]').click(); }
  }
  if (state === 'read-selected') { await nav(page, 'read'); await page.locator('.tok.sino .s').first().click(); }
  if (state.startsWith('glyph-')) {
    await nav(page, 'glyph');
    if (state === 'glyph-answered') {
      await page.locator('#gmode [data-g="quiz"]').click();
      const input = page.locator('input[data-test-cell]').first();
      await input.fill('zzz'); await input.press('Enter');
    } else await page.evaluate(() => scrollTo(0, 3000));
  }
  if (state === 'about') await page.locator('#about').click();
  if (state === 'reset-armed') await page.locator('#reset').click();
  else await quiet(page);
}

export async function storageSnapshot(page) { return page.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().filter(key => key !== 'kb_lang').map(key => [key, localStorage.getItem(key)]))); }
export async function stateSnapshot(page) {
  return page.evaluate(() => {
    const one = selector => document.querySelector(selector);
    const all = selector => [...document.querySelectorAll(selector)];
    const text = selector => one(selector)?.textContent ?? null;
    const data = (selector, key) => all(selector).map(element => element.dataset[key]);
    return {
      view: one('main > section:not(.hidden)').id,
      card: text('#cardbox .giant'), flipped: !!one('#cardbox .reveal'), guesses: all('#cardbox .you').map(element => element.className.includes('sub') ? element.textContent.replace(/^.*?[:：]\s*/, '') : element.className),
      target: data('#target .on', 't'), rule: data('#rulebar .on', 'id'), quiz: text('.qcard .giant'), options: all('.opts button').map(element => [element.dataset.o, element.className]), answered: !!one('#qnext'), ruleTest: !!one('#ruledetail input[data-test-cell]'),
      ffmode: data('#ffmode .on', 'm'), fffilter: data('#fffilter .on', 'f'), fflang: data('#fflang .on', 'l'), ffopen: data('#fflist .tile.open', 'w'), ffcard: text('#fflist .ff-card .giant'), ffflipped: !!one('#fflist .back-line'),
      passage: data('#psel .on', 'p'), selected: data('.tok.sel', 'i'), annotations: one('#showann').checked,
      gmode: data('#gmode .on', 'g'), gfilter: data('#gfilter .on', 'p'), glyphResults: all('#glyphbox input[data-test-cell]').map(element => element.className),
      about: !one('#aboutpanel').classList.contains('hidden'), randomCalls: window.__randomCalls,
    };
  });
}

export async function bodySnapshot(page) {
  return page.evaluate(() => {
    const clone = document.body.cloneNode(true);
    clone.querySelectorAll('script, #lang-footer').forEach(element => element.remove());
    clone.querySelectorAll('*').forEach(element => ['data-i18n', 'data-i18n-text', 'data-i18n-attr', 'data-i18n-params'].forEach(name => element.removeAttribute(name)));
    const logo = clone.querySelector('.bar > a.logo');
    const div = document.createElement('div'); div.className = 'logo'; div.append(...logo.childNodes); logo.replaceWith(div);
    return clone.innerHTML;
  });
}

export async function assertLanguage(page, code) {
  const messages = catalogs[code];
  // D95 adds one backup-date selector; every other header/footer select is still forbidden by D71.
  await expect(page.locator('header select:not(#backup-recovery-select), footer select, #lang-footer')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('lang', messages['meta.html_lang']);
  await expect(page).toHaveTitle(messages['app.title']);
  for (const view of views) expect(await page.locator(`#nav [data-v="${view}"]`).evaluate(button => button.firstChild.data)).toBe(messages[`nav.${view}`] + ' ');
  await expect(page.locator('a.logo')).toHaveAttribute('href', '/');
  if (code === 'ja') await expect(page.locator('.content-note')).toHaveCount(0);
  else await expect(page.locator('main > :first-child.content-note')).toHaveText(messages['notice.content_ja']);
  const counts = await page.locator('.tabcount').allTextContents();
  if (await page.locator('#storage-update-error').count()) {
    // D87 leaves only the Japanese static shell: no card reads or runtime counts.
    await expect(page.locator('#storage-update-error')).toHaveText(messages['storage.update_failed']);
    expect(counts.every(count => count === '')).toBe(true);
    await expect(page.locator('#flip, .rate button')).toHaveCount(0);
    return;
  }
  for (const count of counts) expect(count).toBe(Number(count.replaceAll(',', '')).toLocaleString(messages['meta.number_locale']));
}

export async function assertNoLeftovers(page, code) {
  if (code === 'ja') return;
  const other = code === 'en' ? 'ko' : 'en';
  const found = await page.evaluate(({ own, other }) => {
    const bad = [];
    for (const element of document.querySelectorAll('header, .toolbar, .tab-explain, .rate, .opts, #unknownreview > .sub, .ghead, footer, #aboutpanel')) if (/[\u3040-\u30ff]/u.test(element.textContent)) bad.push([element.id || element.className, element.textContent]);
    for (const element of document.querySelectorAll('[aria-label], [title], [placeholder], [alt]')) for (const name of ['aria-label', 'title', 'placeholder', 'alt']) if (/[\u3040-\u30ff]/u.test(element.getAttribute(name) || '')) bad.push([name, element.outerHTML.slice(0, 350)]);
    for (const element of document.querySelectorAll('[data-i18n]')) {
      const key = element.dataset.i18n;
      if (own[key] !== other[key] && [...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.data === other[key])) bad.push([key, element.textContent]);
    }
    return bad;
  }, { own: catalogs[code], other: catalogs[other] });
  expect(found, `leftover UI language in ${code}`).toEqual([]);
}
