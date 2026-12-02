import { DEFAULT_LOCALE, LOCALES, localeMeta, setLocale, t } from '../i18n/index.js';
import { applyStatic } from '../i18n/static.js';
import { S } from './storage.js';
import { rerenderAll } from './nav.js';
import { langName } from './ui/speech.js';
import { ivLabel, renderCards } from './views/cards.js';
import { state } from './state.js';

export const overviewPath = code => code === DEFAULT_LOCALE ? '/' : `/${code}/`;
export function applyLanguage(code, { initial = false, fromUser = false } = {}) {
  const position = [window.scrollX, window.scrollY];
  setLocale(code);
  if (fromUser) S.set('kb_lang', code);
  document.documentElement.lang = localeMeta().htmlLang;
  document.title = t('app.title');
  applyStatic(document.body);
  const select = document.querySelector('#lang-footer');
  if (initial) {
    select.replaceChildren(...LOCALES.map(value => {
      const option = document.createElement('option');
      option.value = value;
      option.lang = value;
      option.textContent = localeMeta(value).nativeName;
      return option;
    }));
    select.onchange = handleLanguageChange;
  }
  select.value = code;
  {
    let note = document.querySelector('.content-note');
    if (code === 'ja') note?.remove();
    else {
      if (!note) {
        note = document.createElement('p');
        note.className = 'content-note';
        note.setAttribute('role', 'note');
        document.querySelector('main').prepend(note);
      }
      note.textContent = t('notice.content_ja');
    }
  }
  const logo = document.querySelector('a.logo');
  if (logo) logo.setAttribute('href', overviewPath(code));
  if (!initial) {
    rerenderAll();
    syncCachedLabels();
    if (fromUser) select.focus({ preventScroll: true });
    window.scrollTo(...position);
  }
}

function handleLanguageChange(event) {
  applyLanguage(event.currentTarget.value, { fromUser: true });
}

// Hidden views retain their DOM until visited again. Refresh their accessible
// attributes and shared UI labels without creating rounds or progress writes.
function syncCachedLabels() {
  // Stage 3: the Cards view (toolbar, card, labels) is re-rendered in place without choosing a new card.
  if (state.view !== 'cards') renderCards(true);
  document.querySelectorAll('[data-ff-rate]').forEach(button => {
    [...button.childNodes].find(node => node.nodeType === Node.TEXT_NODE).data = button.dataset.ffRate === 'miss' ? t('ff.rate_miss') : t('ff.rate_ok');
  });
  document.querySelectorAll('#gvi, #gzh').forEach(input => input.placeholder = t('cards.guess_placeholder'));
  document.querySelectorAll('.spk').forEach(button => {
    const label = t('speech.play_in', { lang: langName(button.dataset.lang) });
    button.setAttribute('aria-label', label);
    button.title = label;
  });
  const ratings = [t('cards.rate_again'), t('cards.rate_hard'), t('cards.rate_ok'), t('cards.rate_easy')];
  document.querySelectorAll('.rate button[data-r]').forEach(button => {
    const index = Number(button.dataset.r);
    [...button.childNodes].find(node => node.nodeType === Node.TEXT_NODE).data = ratings[index];
    const small = button.querySelector('small');
    if (small) small.textContent = ivLabel(index);
  });
  const unknown = document.querySelector('#unknownreview > .sub');
  if (unknown) unknown.textContent = t('read.unknown');
  const headings = [t('glyph.col_jp'), t('glyph.col_kr'), t('glyph.col_cn'), t('glyph.col_reading')];
  document.querySelectorAll('.ghead > span').forEach((span, index) => span.textContent = headings[index]);
}
