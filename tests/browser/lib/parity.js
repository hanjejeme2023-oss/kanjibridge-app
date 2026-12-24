import { assertClickedNavVisible, selectedNavOverflow, NAV_VISIBILITY_OVERFLOW_PX } from './layout.js';
import { expect, test } from '@playwright/test';
import { createRequire } from 'node:module';
import path from 'node:path';
import { isAbortedFontError } from './console-errors.js';
import { BASELINE_ORIGIN, PARITY_ORIGIN } from './ports.js';

const require = createRequire(import.meta.url);
const playwrightCoreDirectory = path.dirname(require.resolve('playwright-core'));
const { PNG } = require(path.join(playwrightCoreDirectory, 'lib/utilsBundle.js'));

const BASELINE_URL = `${BASELINE_ORIGIN}/index.html`;
const NEW_URL = `${PARITY_ORIGIN}/app/?lang=ja`;
const FIXED_TIME = '2026-11-24T10:00:00+09:00';
// Stage 3 N10 (docs/STAGE3_SPEC.md §13.3): the new keys of §3.2 and kb_newtoday; Stage 3.1 adds kb_srs_undo.
// D99/D104: kb_records_epoch is the internal marker that makes other tabs reload after a reset.
// D88 adds only the authorized device-only kb_debug_log; its contents/exclusion have dedicated tests.
const N10_KEYS = /^(?:kb_sm2_version|kb_fsrs_archive_version|kb_archive_fsrs|kb_debug_log|kb_records_epoch|kb_fsrs_(?:zh|vi)|kb_revkeys|kb_revlog_\d{4}-\d{2}|kb_srs_(?:known|day|cfg|ui|meta|undo)|kb_newtoday)$/;

function initScript({ seed, speech = 'voices', storage = {}, storageUnavailable = false }) {
  let randomState = seed >>> 0;
  Math.random = () => {
    randomState += 0x6D2B79F5;
    let value = randomState;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  window.__speech = [];
  if (speech === 'missing') {
    delete window.speechSynthesis;
    delete window.SpeechSynthesisUtterance;
  } else {
    const voices = speech === 'none' ? [] : [
      { name: 'Test zh', lang: 'zh-CN' },
      { name: 'Test vi', lang: 'vi-VN' },
    ];
    class Utterance {
      constructor(text) { this.text = text; this.lang = ''; this.rate = 1; this.voice = null; }
    }
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: Utterance });
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => voices,
        addEventListener: () => {},
        cancel: () => {},
        speak: (utterance) => {
          window.__speech.push([utterance.text, utterance.lang, utterance.rate]);
          if (utterance.onend) utterance.onend();
        },
      },
    });
  }
  if (storageUnavailable) {
    Storage.prototype.getItem = () => { throw new Error('storage unavailable'); };
    Storage.prototype.setItem = () => { throw new Error('storage unavailable'); };
  } else {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }
}

async function quiet(page) {
  await page.evaluate(() => new Promise((resolve, reject) => {
    let timer;
    const finish = () => { observer.disconnect(); resolve(); };
    const observer = new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(finish, 300);
    });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    timer = setTimeout(finish, 300);
    setTimeout(() => { observer.disconnect(); reject(new Error('page did not become quiet')); }, 60_000);
  }));
}

async function selectorPath(page, normalise) {
  return page.evaluate(normalise => {
    const element = document.activeElement;
    if (!element || element === document.body) return 'body';
    const parts = [];
    let current = element;
    while (current && current !== document.body) {
      let part = current.tagName.toLowerCase();
      if (current.id) part += `#${current.id}`;
      if (current.classList.length) part += `.${[...current.classList].join('.')}`;
      if (current.parentElement) {
        const siblings = [...current.parentElement.children]
          .filter(sibling => !normalise || !['pairsmode','pairsbox','sync-controls','sync-choice','sync-signout','sync-notice','backup-dialog'].includes(sibling.id)); // Stage 3.1 N13: as if the Rules | Sound pairs elements were removed.
        part += `:nth-child(${siblings.indexOf(current) + 1})`;
      }
      parts.unshift(part);
      current = current.parentElement;
    }
    return `body>${parts.join('>')}`;
  }, normalise);
}

// Note 17: keep the pointer off false-friend tiles after closing About in P1-56.
async function neutralPointer(pages) {
  for (const page of pages) await page.mouse.move(0, 0);
  const targets = await Promise.all(pages.map(page => page.evaluate(() => {
    const element = document.elementFromPoint(0, 0);
    return {
      tag: element?.tagName ?? null,
      namespace: element?.namespaceURI ?? null,
      interactive: !!element?.closest('a,button,input,select,textarea,option,optgroup,fieldset,output,datalist,[role="link"],[role="button"]'),
    };
  })));
  expect(targets[0].tag, 'Note 17 neutral-pointer guard: no baseline element').not.toBeNull();
  expect(targets[1], 'Note 17 neutral-pointer guard: different element kinds').toEqual(targets[0]);
  expect(targets[0].interactive, 'Note 17 neutral-pointer guard: interactive element').toBe(false);
}

export async function withCaptureSetup(pages, name, capture) {
  // Stage 3 N11 (§13.3): the nav's scrollLeft is not compared (the Note 25 / D45 fix scrolls the new app's nav).
  // The visibility guard replaces the comparison; both navs are then set to 0 so the geometry is comparable.
  // Stage 3 N8 (§13.3): #topstat text is ignored, its geometry compared: both pages show the new app's text while measuring.
  const topstat = await pages[1].evaluate(() => document.querySelector('#topstat').textContent);
  const baselineTopstat = await pages[0].evaluate((text) => { const el = document.querySelector('#topstat'), old = el.textContent; el.textContent = text; return old; }, topstat);
  // Stage 3 N9 (§13.3): the False friends mode button label ("Flashcards" -> "Learn"), text only: both pages show the new label.
  const modeLabel = await pages[1].evaluate(() => document.querySelector('#ffmode button[data-m="cards"]').textContent);
  const baselineMode = await pages[0].evaluate((text) => { const el = document.querySelector('#ffmode button[data-m="cards"]'), old = el.textContent; el.textContent = text; return old; }, modeLabel);
  // Stage 3 N12 (§13.3, D46): in Together (kb_target "both") the Cards nav count counts both decks (§5.7), so its text is
  // ignored like N8: both pages show the new app's text while measuring. In every other target it is compared as before.
  // The value itself is tested in cards.spec.js ("Together: the Cards nav count ...").
  const together = await pages[1].evaluate(() => { try { return localStorage.getItem('kb_target') === '"both"'; } catch { return false; } });
  const navCount = together ? await pages[1].evaluate(() => document.querySelector('#count-cards').textContent) : null;
  const baselineCount = together ? await pages[0].evaluate((text) => { const el = document.querySelector('#count-cards'), old = el.textContent; el.textContent = text; return old; }, navCount) : null;
  const overflow = await selectedNavOverflow(pages[1]);
  expect(Math.max(...Object.values(overflow)), `${name}: nav clipping ${JSON.stringify(overflow)}`).toBeLessThanOrEqual(NAV_VISIBILITY_OVERFLOW_PX);
  const savedScroll = await pages[1].evaluate(() => document.querySelector('#nav').scrollLeft);
  await Promise.all(pages.map(page => page.evaluate(() => { document.querySelector('#nav').scrollLeft = 0; })));
  const [baseline, current] = await Promise.all(pages.map(page => page.evaluate(() => {
    const nav = document.querySelector('#nav');
    const rect = element => element?.getBoundingClientRect().toJSON() ?? null;
    return {
      header: [...document.querySelector('header').querySelectorAll('*')].filter(el=>!el.closest('#sync-controls')).map(rect),
      nav: rect(nav), selected: rect(nav.querySelector('button.on')),
      scrollLeft: nav.scrollLeft, scrollWidth: nav.scrollWidth, clientWidth: nav.clientWidth,
      viewport: innerWidth,
    };
  })));
  expect(current, `${name}: Japanese header geometry and nav offset`).toEqual(baseline);
  // G2-F1: enforce absolute desktop bounds only when app v2 meets them here.
  // Japanese fallback-font overflow must still match the baseline exactly.
  if (current.viewport === 1280 && (baseline.scrollLeft !== 0 || baseline.scrollWidth > baseline.clientWidth)) {
    const metrics = ({ scrollWidth, clientWidth, scrollLeft }) => ({ scrollWidth, clientWidth, scrollLeft });
    console.log(`[G2-F1] ${name}: inherited Japanese desktop nav; baseline=${JSON.stringify(metrics(baseline))}; current=${JSON.stringify(metrics(current))}`);
  } else if (current.viewport === 1280) {
    expect(current.scrollLeft, `${name}: desktop nav offset`).toBe(0);
    expect(current.scrollWidth, `${name}: desktop nav fits`).toBeLessThanOrEqual(current.clientWidth);
  }
  // Stage 3.1 N13 (docs/STAGE3_1_SPEC.md §10, D63): the Rules | Sound pairs switch of the Sound rules view is set to display:none on the
  // new page before measuring, so that the view is compared as before. It and the Sound pairs box are left out of the markup
  // and the style lists of the new page (rawSnapshot).
  const pairsPrior = await pages[1].evaluate(() => {
    const bar = document.querySelector('#pairsmode');
    if (!bar) return null;
    const style = bar.getAttribute('style');
    bar.style.display = 'none';
    return { style };
  });
  // Stage 3 N14 (docs/STAGE3_SPEC.md §13.3, D91): app v2 has no highlight in the Japanese example translations. On the new
  // page only each mark[data-ja] is unwrapped while measuring (its text stays in place), then the same mark is put back
  // around the same nodes. Every other element, the source <mark> included, is measured as it is.
  const jaMarks = await pages[1].evaluateHandle(() => [...document.querySelectorAll('.example .translation mark[data-ja]')]
    .map((mark) => {
      const saved = { mark, parent: mark.parentNode, next: mark.nextSibling, nodes: [...mark.childNodes] };
      mark.replaceWith(...saved.nodes);
      return saved;
    }));
  // N16 (D111): the footer's Reset button of app v2 is in the account menu of the new app. Only that button is
  // taken out of the baseline page while measuring, then put back in the same place.
  const resetButton = await pages[0].evaluateHandle(() => {
    const node = document.querySelector('footer #reset');
    const saved = node && { node, parent: node.parentNode, next: node.nextSibling };
    node?.remove();
    return saved;
  });
  try {
    if (name.split('-retry-')[0] === 'P1-56') await neutralPointer(pages);
    return await capture();
  } finally {
    await pages[1].evaluate((prior) => {
      const bar = document.querySelector('#pairsmode');
      if (!bar || !prior) return;
      if (prior.style === null) bar.removeAttribute('style');
      else bar.setAttribute('style', prior.style);
    }, pairsPrior);
    // Last mark first: the saved next sibling of an earlier mark may be a later mark.
    await jaMarks.evaluate((saved) => {
      for (const { mark, parent, next, nodes } of saved.reverse()) {
        parent.insertBefore(mark, next);
        mark.append(...nodes);
      }
    });
    await jaMarks.dispose();
    await resetButton.evaluate((saved) => saved?.parent.insertBefore(saved.node, saved.next));
    await resetButton.dispose();
    await pages[1].evaluate((left) => { document.querySelector('#nav').scrollLeft = left; }, savedScroll);
    await pages[0].evaluate(([stat, mode]) => { document.querySelector('#topstat').textContent = stat; document.querySelector('#ffmode button[data-m="cards"]').textContent = mode; }, [baselineTopstat, baselineMode]);
    if (together) await pages[0].evaluate((text) => { document.querySelector('#count-cards').textContent = text; }, baselineCount);
  }
}

async function rawSnapshot(page, styles, captureScreenshot, normalise) {
  await page.evaluate(async () => {
    const position = [scrollX, scrollY];
    const prior = document.body.getAttribute('style');
    document.body.style.display = 'none';
    void document.body.offsetHeight;
    if (prior === null) document.body.removeAttribute('style');
    else document.body.setAttribute('style', prior);
    scrollTo(...position);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    document.getAnimations().forEach((animation) => animation.finish());
  });
  const value = await page.evaluate(({ styles, normalise, n10: n10Source }) => {
    const n10 = new RegExp(n10Source);
    const clone = document.body.cloneNode(true);
    clone.querySelectorAll('script').forEach((node) => node.remove());
    // Stage 3 Cards removal (§13.3): the Cards view is not compared, also while hidden behind another view.
    clone.querySelector('#v-cards')?.replaceChildren();
    // Stage 3 N8: #topstat text ignored (its geometry is still compared in the header check and screenshots).
    clone.querySelector('#topstat')?.replaceChildren();
    if (normalise) {
      // N1: invisible translation markers only.
      clone.querySelectorAll('*').forEach(element => {
        ['data-i18n', 'data-i18n-text', 'data-i18n-attr', 'data-i18n-params'].forEach(name => element.removeAttribute(name));
      });
      // N2: only the header logo changes element type.
      const logo = clone.querySelector('.bar > a.logo');
      if (logo) { const div = document.createElement('div'); div.className = 'logo'; div.append(...logo.childNodes); logo.replaceWith(div); }
      // N13: the Rules | Sound pairs switch and the Sound pairs box (Stage 3.1) do not exist in app v2.
      // N15 (D93, docs/BACKUP.md): neither do #backup-dialog and the #backup-file input state.
      clone.querySelectorAll('#pairsmode, #pairsbox, #sync-controls, #sync-choice, #sync-signout, #sync-notice, #backup-dialog').forEach(element => element.remove());
      // N4: Japanese has no content notice, including in the live page.
      if (document.querySelector('.content-note')) throw new Error('N4: Japanese content notice must not exist');
    }
    const footer = clone.querySelector('footer');
    if (footer) {
      let node = footer.nextSibling;
      while (node) {
        const next = node.nextSibling;
        if (node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) node.remove();
        node = next;
      }
    }
    const css = [...document.styleSheets]
      .filter((sheet) => !sheet.href || new URL(sheet.href).origin === location.origin)
      .flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText));
    // N6: additional rules may style only the explicitly approved additions/locales.
    // Chromium also exposes an empty cssRules list on ordinary CSSStyleRule
    // objects (CSS nesting API); only CSSMediaRule is an allowed grouping rule.
    const allowedRule = rule => rule.constructor.name === 'CSSMediaRule'
      ? [...rule.cssRules].every(allowedRule)
      : !!rule.selectorText && !rule.cssRules?.length && rule.selectorText.split(',').every(selector => /^(?:a\.logo|#lang|\.content-note|html:lang\()/.test(selector.trim()));
    const cssAllowed = normalise ? [...document.styleSheets]
      .filter(sheet => !sheet.href || new URL(sheet.href).origin === location.origin)
      .flatMap(sheet => [...sheet.cssRules].map(allowedRule)) : null;
    const metadata = [...document.head.querySelectorAll('meta,title,link[rel="preconnect"],link[href*="fonts.googleapis.com"]')]
      .map((element) => element.outerHTML);
    const forms = [...document.querySelectorAll('input')].filter((input) => !input.closest('#v-cards') && !(normalise && (input.closest('#pairsbox') || input.id === 'backup-file'))).map((input) => [
      input.id ? `#${input.id}` : input.dataset.testCell ? `[data-test-cell="${input.dataset.testCell}"]` : input.outerHTML,
      input.value,
      input.checked,
    ]);
    let storage;
    try {
      storage = Object.keys(localStorage).filter((key) => !n10.test(key)).sort().map((key) => [key, localStorage.getItem(key)]);
    } catch (error) {
      storage = [`unavailable: ${error.message}`];
    }
    const bad = (document.querySelector('main').innerText + document.querySelector('header').innerText)
      .match(/undefined|NaN|\bnull\b|\[object/g) || [];
    let computed = null;
    const logoStyleIndices = [];
    if (styles) {
      const elements = [
        ...[...document.querySelectorAll('header *')].filter(el=>!normalise||!el.closest('#sync-controls')),
        ...[...document.querySelectorAll('main *')].filter((element) => !element.closest('#v-cards') && !(normalise && element.closest('#pairsmode, #pairsbox'))).slice(0, 400),
        ...document.querySelectorAll('footer *'),
      ];
      computed = elements.map((element, index) => {
        if (normalise && element.closest('.logo')) logoStyleIndices.push(index);
        const style = getComputedStyle(element);
        return [normalise && element.matches('a.logo') ? 'DIV' : element.tagName, [...style].sort().map((property) => [property, style.getPropertyValue(property)])];
      });
    }
    return {
      body: clone.innerHTML,
      title: document.title,
      lang: document.documentElement.lang,
      metadata,
      forms,
      scroll: [scrollX, scrollY],
      storage,
      speech: window.__speech,
      css,
      bad,
      computed,
      cssAllowed,
      logoStyleIndices,
    };
  }, { styles, normalise, n10: N10_KEYS.source });
  value.focus = await selectorPath(page, normalise);
  // N8: the #topstat box is masked on both pages (same geometry, text ignored).
  value.screenshot = captureScreenshot ? await page.screenshot({ animations: 'disabled', caret: 'hide', mask: [page.locator('#topstat')], maskColor: '#FF00FF' }) : null;
  return value;
}

function firstDifference(left, right) {
  const length = Math.max(left.length, right.length);
  let index = 0;
  while (index < length && left[index] === right[index]) index += 1;
  return `${left.slice(Math.max(0, index - 100), index + 100)}\n---\n${right.slice(Math.max(0, index - 100), index + 100)}`;
}

function comparePngPixels(left, right) {
  const a = PNG.sync.read(left);
  const b = PNG.sync.read(right);
  return a.width === b.width && a.height === b.height && Buffer.from(a.data).equals(Buffer.from(b.data));
}

function describePngDifference(left, right) {
  const a = PNG.sync.read(left);
  const b = PNG.sync.read(right);
  let count = 0;
  let minX = Infinity; let minY = Infinity; let maxX = -1; let maxY = -1;
  const width = Math.min(a.width, b.width);
  const height = Math.min(a.height, b.height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const ai = (y * a.width + x) * 4;
      const bi = (y * b.width + x) * 4;
      if (a.data[ai] !== b.data[bi] || a.data[ai + 1] !== b.data[bi + 1]
        || a.data[ai + 2] !== b.data[bi + 2] || a.data[ai + 3] !== b.data[bi + 3]) {
        count += 1; minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
      }
    }
  }
  return `${count} differing pixels; bounds ${minX},${minY}..${maxX},${maxY}; dimensions ${a.width}x${a.height}/${b.width}x${b.height}`;
}

function pngDifferenceStats(left, right) {
  const a = PNG.sync.read(left);
  const b = PNG.sync.read(right);
  if (a.width !== b.width || a.height !== b.height) return { count: Infinity, maxDelta: Infinity };
  let count = 0; let maxDelta = 0;
  for (let index = 0; index < a.data.length; index += 4) {
    const delta = Math.max(
      Math.abs(a.data[index] - b.data[index]),
      Math.abs(a.data[index + 1] - b.data[index + 1]),
      Math.abs(a.data[index + 2] - b.data[index + 2]),
      Math.abs(a.data[index + 3] - b.data[index + 3]),
    );
    if (delta) { count += 1; maxDelta = Math.max(maxDelta, delta); }
  }
  return { count, maxDelta };
}

function makePngDiff(left, right) {
  const a = PNG.sync.read(left);
  const b = PNG.sync.read(right);
  const width = Math.max(a.width, b.width);
  const height = Math.max(a.height, b.height);
  const diff = new PNG({ width, height });
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const out = (y * width + x) * 4;
      const ai = (y * a.width + x) * 4;
      const bi = (y * b.width + x) * 4;
      const same = x < a.width && y < a.height && x < b.width && y < b.height
        && a.data[ai] === b.data[bi]
        && a.data[ai + 1] === b.data[bi + 1]
        && a.data[ai + 2] === b.data[bi + 2]
        && a.data[ai + 3] === b.data[bi + 3];
      diff.data[out] = same ? Math.round(a.data[ai] * 0.25 + 191) : 255;
      diff.data[out + 1] = same ? Math.round(a.data[ai + 1] * 0.25 + 191) : 0;
      diff.data[out + 2] = same ? Math.round(a.data[ai + 2] * 0.25 + 191) : 0;
      diff.data[out + 3] = 255;
    }
  }
  return PNG.sync.write(diff);
}

export async function createParity(browser, options = {}) {
  const settings = {
    viewport: options.viewport ?? { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
    reducedMotion: 'reduce',
  };
  const contexts = await Promise.all([browser.newContext(settings), browser.newContext(settings)]);
  const records = [];
  const pages = [];
  for (let index = 0; index < contexts.length; index += 1) {
    const context = contexts[index];
    const record = { errors: [], pageErrors: [], requests: [], aborted: [], fontErrors: [] };
    records.push(record);
    // Stage 3.1 N13: on the new page only, the Rules | Sound pairs switch is display:none from the moment it exists (also while
    // steps click and hover), so that its 62px never moves the clicked controls away from the pointer. Same effect as app v2.
    if (index === 1) {
      await context.addInitScript(() => {
        // N17 (D112): the layout rules of src/app/selectors.css, and only those, are taken out of the new page, so that
        // wrapped selectors and ミュート are compared as before. selectors.spec.js tests the new layout.
        const N17 = ['#v-read #psel', '#v-read #psel button', '.seg.glyph-filters', '.seg.glyph-filters button', 'header #mute', 'header .bar'];
        // A @media rule goes only when everything inside it is listed.
        const listed = rule => N17.includes(rule.selectorText) || (!rule.selectorText && !!rule.cssRules?.length && [...rule.cssRules].every(listed));
        window.__n17 = 0;
        const hide = () => {
          for (const sheet of document.styleSheets) {
            if (sheet.href && new URL(sheet.href).origin !== location.origin) continue;
            for (let i = sheet.cssRules.length - 1; i >= 0; i--) if (listed(sheet.cssRules[i])) { sheet.deleteRule(i); window.__n17++; }
          }
          const bar = document.querySelector('#pairsmode'); if (bar && bar.style.display !== 'none') bar.style.display = 'none';
          // D75: remove only Stage 4 controls and their two-row mobile header layout from v2 comparison.
          const sync=document.querySelector('#sync-controls');
          if(sync){
            if(sync.style.display!=='none')sync.style.display='none';
            for(const el of document.querySelectorAll('header .bar, #nav, header .logo'))if(el.hasAttribute('style'))el.removeAttribute('style');
          }
        };
        new MutationObserver(hide).observe(document, { childList: true, subtree: true });
        document.addEventListener('DOMContentLoaded', hide);
      });
    }
    await context.addInitScript(initScript, {
      seed: 20261124,
      speech: options.speech ?? 'voices',
      storage: { ...(options.storage ?? {}), kb_lang: JSON.stringify('ja') },
      storageUnavailable: options.storageUnavailable ?? false,
    });
    await context.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      record.requests.push(url.href);
      if (url.hostname !== '127.0.0.1') {
        record.aborted.push(url.href);
        await route.abort();
      } else await route.continue();
    });
    const page = await context.newPage();
    page.on('pageerror', (error) => record.pageErrors.push(String(error)));
    page.on('console', (message) => {
      if (message.type() !== 'error') return;
      const entry = { text: message.text(), url: message.location().url };
      if (isAbortedFontError(message, record.aborted)) record.fontErrors.push(entry);
      else record.errors.push(entry);
    });
    await page.clock.setFixedTime(new Date(FIXED_TIME));
    pages.push(page);
  }
  await pages[0].goto(BASELINE_URL, { waitUntil: 'load' });
  await pages[1].goto(NEW_URL, { waitUntil: 'load' });
  await pages[1].waitForFunction(() => document.documentElement.lang === 'ja');
  await Promise.all(pages.map(quiet));
  expect(await pages[1].evaluate(() => window.__n17), 'N17 removes exactly the six D112 rules').toBe(6);

  const api = {
    baseline: pages[0],
    current: pages[1],
    async valueFromBaseline(callback) { return callback(pages[0]); },
    async act(callback, { settle = true } = {}) {
      await callback(pages[0]);
      await callback(pages[1]);
      if (settle) await Promise.all(pages.map(quiet));
    },
    async checkpoint(name, { styles = false, screenshot = true } = {}) {
      // Stage 3 (§13.3): a checkpoint taken while the Cards view is shown is no longer compared.
      const cardsShown = await Promise.all(pages.map((page) => page.evaluate(() => !document.querySelector('#v-cards').classList.contains('hidden'))));
      expect(cardsShown[1], `${name}: both apps show the same view`).toBe(cardsShown[0]);
      if (cardsShown[1]) { test.info().annotations.push({ type: 'cards-checkpoint-skipped', description: name }); return; }
      await Promise.all(pages.map((page) => page.evaluate(() => document.fonts.ready)));
      const [left, right] = await withCaptureSetup(pages, name, async () => screenshot
        ? [await rawSnapshot(pages[0], styles, true, false), await rawSnapshot(pages[1], styles, true, true)]
        : await Promise.all(pages.map((page, index) => rawSnapshot(page, styles, false, index === 1))));
      // N5: ignore cursor only on the logo subtree; every layout/colour property still compares.
      for (const index of right.logoStyleIndices) {
        for (const entry of right.computed[index][1]) if (entry[0] === 'cursor') entry[1] = left.computed[index][1].find(item => item[0] === 'cursor')[1];
      }
      expect(right.css.slice(0, left.css.length), `${name}: N6 original CSS rules`).toEqual(left.css);
      expect(right.cssAllowed.slice(left.css.length).every(Boolean), `${name}: N6 unapproved additional CSS`).toBe(true);
      right.css = right.css.slice(0, left.css.length);
      delete left.cssAllowed; delete right.cssAllowed;
      delete left.logoStyleIndices; delete right.logoStyleIndices;
      let leftShot = left.screenshot;
      let rightShot = right.screenshot;
      delete left.screenshot;
      delete right.screenshot;
      expect(left.bad, `${name}: baseline bad text`).toEqual([]);
      expect(right.bad, `${name}: new bad text`).toEqual([]);
      if (left.body !== right.body) throw new Error(`${name}: body markup differs\n${firstDifference(left.body, right.body)}`);
      expect(right, `${name}: snapshot`).toEqual(left);
      for (let attempt = 0; screenshot && attempt < 5 && !comparePngPixels(leftShot, rightShot); attempt += 1) {
        await Promise.all(pages.map((page) => page.waitForTimeout(250)));
        [leftShot, rightShot] = await withCaptureSetup(pages, `${name}-retry-${attempt + 1}`, async () => [
          // Open note 29(a): use the same repaint and capture path on both pages.
          (await rawSnapshot(pages[0], false, true, false)).screenshot,
          (await rawSnapshot(pages[1], false, true, true)).screenshot,
        ]);
      }
      const exactPixels = !screenshot || comparePngPixels(leftShot, rightShot);
      const stats = exactPixels ? { count: 0, maxDelta: 0 } : pngDifferenceStats(leftShot, rightShot);
      const windowsRasterMatch = process.platform === 'win32' && stats.count <= 64 && stats.maxDelta <= 1;
      const pixelsMatch = exactPixels || windowsRasterMatch;
      if (!exactPixels) {
        await test.info().attach(`${name}-baseline.png`, { body: leftShot, contentType: 'image/png' });
        await test.info().attach(`${name}-new.png`, { body: rightShot, contentType: 'image/png' });
        await test.info().attach(`${name}-diff.png`, { body: makePngDiff(leftShot, rightShot), contentType: 'image/png' });
      }
      expect(pixelsMatch, `${name}: decoded screenshot pixels; ${pixelsMatch ? '' : describePngDifference(leftShot, rightShot)}`).toBe(true);
    },
    async close() {
      try {
        for (const [index, record] of records.entries()) {
          expect(record.pageErrors, `${index ? 'new' : 'baseline'} page errors`).toEqual([]);
          expect(record.errors, `${index ? 'new' : 'baseline'} console errors`).toEqual([]);
          expect(record.requests.filter((url) => {
            const host = new URL(url).hostname;
            return !['127.0.0.1', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(host);
          }), 'unexpected requests').toEqual([]);
        }
      } finally {
        await Promise.all(contexts.map((context) => context.close()));
      }
    },
  };
  return api;
}

export async function inspectBaseline(browser, callback) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
  });
  try {
    await context.route('**/*', (route) => new URL(route.request().url()).hostname === '127.0.0.1'
      ? route.continue() : route.abort());
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date(FIXED_TIME));
    await page.goto(BASELINE_URL, { waitUntil: 'load' });
    return await callback(page);
  } finally {
    await context.close();
  }
}

export async function nav(page, view) {
  await page.locator(`#nav button[data-v="${view}"]`).click();
  await assertClickedNavVisible(page, view);
}
