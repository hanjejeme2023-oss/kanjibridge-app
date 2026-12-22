import './styles.css';
import './i18n.css';
import { buildModel } from './data/model.js';
import { setModel } from './data/instance.js';
import { initSpeech, initAutoplay } from './ui/speech.js';
import { initNav, render } from './nav.js';
import { initCards } from './views/cards.js';
import { initRules } from './views/rules.js';
import { initFF } from './views/ff.js';
import { initRead } from './views/read.js';
import { initGlyph } from './views/glyph.js';
import { initKeyboard } from './keyboard.js';
import { initAbout, initReset } from './footer.js';
import { initOwner } from './owner/panel.js';

import { applyStatic } from '../i18n/static.js';
import { loadData } from './data/load.js';
import { t } from '../i18n/index.js';
import { upgrade } from './srs/upgrade.js';

async function start() {
  applyStatic(document.body);
  if (!upgrade()) {
    const alert = document.createElement('p');
    alert.id = 'storage-update-error';
    alert.setAttribute('role', 'alert');
    alert.textContent = t('storage.update_failed');
    document.querySelector('main').replaceChildren(alert);
    return; // No card reads, grading, undo, handlers or daily writes before commit.
  }
  await loadData();
  setModel(buildModel(window.KB_DATA));
  initSpeech();
  initAutoplay();
  initNav();
  initCards();
  initRules();
  initFF();
  initRead();
  initGlyph();
  initKeyboard();
  initAbout();
  initReset();
  render();
  initOwner();
}

start();
