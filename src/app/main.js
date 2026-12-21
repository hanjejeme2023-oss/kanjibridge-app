import './styles.css';
import './i18n.css';
import { buildModel } from './data/model.js';
import { setModel } from './data/instance.js';
import { initSpeech, initAutoplay } from './ui/speech.js';
import { initNav, render, switchView } from './nav.js';
import { initCards } from './views/cards.js';
import { initRules } from './views/rules.js';
import { initFF } from './views/ff.js';
import { initRead } from './views/read.js';
import { initGlyph } from './views/glyph.js';
import { initKeyboard } from './keyboard.js';
import { initAbout, initReset } from './footer.js';
import { state } from './state.js';
import { initSyncUI } from './ui/sync.js';
import { initSync } from '../sync/index.js';
import { refreshSyncedState } from './sync-state.js';
import { initOwner } from './owner/panel.js';

import { applyStatic } from '../i18n/static.js';
import { loadData } from './data/load.js';

async function start() {
  applyStatic(document.body);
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
  const url = new URL(location.href), view = url.searchParams.get('sync_view');
  if (['cards','rules','ff','read','glyph'].includes(view)) {
    switchView(view); url.searchParams.delete('sync_view'); history.replaceState(null,'',url);
  }
  const sync = await initSync({ onData: refreshSyncedState, returnTo: () => {
    const target = new URL(location.href); target.searchParams.set('sync_view',state.view); return target.href;
  } });
  initSyncUI(sync);
}

start();
