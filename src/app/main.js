import './styles.css';
import './i18n.css';
import './selectors.css';
import './app-ui.css';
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
import { initAbout, requestReset } from './footer.js';
import { state } from './state.js';
import { initSyncUI } from './ui/sync.js';
import { initSync } from '../sync/index.js';
import { refreshSyncedState, watchOtherTabs } from './sync-state.js';
import { initUnsaved } from './ui/unsaved.js';
import { initOwner } from './owner/panel.js';

import { applyStatic } from '../i18n/static.js';
import { loadData, loadJaSpans } from './data/load.js';
import { t } from '../i18n/index.js';
import { debugLog } from './debug.js';
import { restoreListening } from './srs/scheduler.js';
import { upgrade } from './srs/upgrade.js';
import { S, EPOCH_KEY } from './storage.js';
import { recoverRecords, interrupted } from '../backup/commit.js';
import { createIndexedDbVault } from '../backup/safety.js';

window.addEventListener('error', () => debugLog('error','runtime'));
window.addEventListener('unhandledrejection', () => debugLog('error','runtime'));

async function start() {
  applyStatic(document.body);
  // D98/D99: finish or undo an interrupted replacement before anything reads the records,
  // and reload this tab when another tab replaces them.
  const vault = createIndexedDbVault();
  if (interrupted()) await recoverRecords({ vault });
  S.watchEpoch(() => location.reload());
  window.addEventListener('storage', event => { if (event.key === EPOCH_KEY) S.stale(); });
  window.addEventListener('pageshow', () => S.stale());
  if (!upgrade()) {
    const alert = document.createElement('p');
    alert.id = 'storage-update-error';
    alert.setAttribute('role', 'alert');
    alert.textContent = t('storage.update_failed');
    document.querySelector('main').replaceChildren(alert);
    return; // No card reads, grading, undo, handlers or daily writes before commit.
  }
  const [, jaSpans] = await Promise.all([loadData(), loadJaSpans()]);
  setModel(buildModel(window.KB_DATA, jaSpans, import.meta.env.MODE === 'parity-test' ? { corrections: null } : {}));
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
  initUnsaved();
  restoreListening(Date.now());
  render();
  watchOtherTabs();
  initOwner();
  const url = new URL(location.href), view = url.searchParams.get('sync_view');
  if (['cards','rules','ff','read','glyph'].includes(view)) {
    switchView(view); url.searchParams.delete('sync_view'); history.replaceState(null,'',url);
  }
  const sync = await initSync({ vault, onData: refreshSyncedState, returnTo: () => {
    const target = new URL(location.href); target.searchParams.set('sync_view',state.view); return target.href;
  } });
  initSyncUI(sync, { onReset: () => requestReset(sync) });
}

start();
