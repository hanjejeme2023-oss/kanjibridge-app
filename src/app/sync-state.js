// Refresh the current screen after remote data is materialized, without reloading the page.
import { refreshStore, resetStoreCache } from './srs/store.js';
import { logKey, syncedKey } from '../sync/local.js';
import { dropPairsRound } from './views/pairs.js';
import { S } from './storage.js';
import { state } from './state.js';
import { model } from './data/instance.js';
import { cleanFFStats, cleanRuleProgress, cleanTestResults } from './lib/results.js';
import { syncMute, syncAuto, stopSpeech } from './ui/speech.js';
import { clearEstimateCache } from './srs/estimate.js';
import { setDayStart } from './srs/day.js';
import { deck } from './srs/config.js';
import { render, updateCounts } from './nav.js';
import { $$ } from './dom.js';
import { refreshSyncedCards, topStat } from './views/cards.js';
import { debugLog } from './debug.js';

// D121: another tab of this browser has studied. Take its records over before this tab writes anything.
export function watchOtherTabs() {
  let timer = null;
  window.addEventListener('storage', ({ key }) => {
    if (key !== null && !syncedKey(key) && !logKey(key)) return;
    clearTimeout(timer);
    timer = setTimeout(() => { refreshStore(); refreshSyncedState(); }, 50);
  });
}

export function refreshSyncedState({replace = false} = {}) {
  if (replace) {
    resetStoreCache(); stopSpeech(); dropPairsRound();
    Object.assign(state,{cur:null,flipped:false,guess:'',practice:null,screen:'cards',lastLang:null,
      undone:null,previews:null,hardNote:false,played:false,shownAt:0,revealAt:null,quiz:null,
      ffcur:null,ffprev:null,ffbatch:null,ffflipped:false,ffUndone:null,ffShownAt:0,ffRevealAt:null,doneToday:0,srs:S.get('kb_srs',{}),
      newToday:S.get('kb_newtoday',{date:'',ids:[]})});
    state.glyphOpened?.clear();
  }
  const list = key => { const v = S.get(key,[]); return Array.isArray(v) ? v : []; };
  state.custom = [...new Set(list('kb_custom').filter(id => model.ALL_WORD_IDS.has(id)))];
  state.readIds = new Set(list('kb_read').filter(id => model.PASSAGE_IDS.has(id)));
  state.rprog = cleanRuleProgress(S.get('kb_rules',{}));
  state.ruleResults = cleanTestResults(S.get('kb_ruletest',{}));
  state.gresults = cleanTestResults(S.get('kb_glyphquiz',{}),model.GLYPH_IDS);
  state.ffstats = cleanFFStats(S.get('kb_ffcard',{}));
  // A synced target takes effect at the next card boundary, never halfway through an answer.
  if (!state.cur && !state.ffcur) {
    state.targetRaw = S.get('kb_target','vi');
    state.target = ['vi','zh','both'].includes(state.targetRaw) ? state.targetRaw : 'vi';
  }
  $$('#target button').forEach(b => b.classList.toggle('on',b.dataset.t===state.target));
  const wasMuted = state.mute;
  state.mute = S.get('kb_mute',false); state.autoplay = S.get('kb_auto',true);
  syncMute(); syncAuto(); if (state.mute && !wasMuted) stopSpeech();
  setDayStart(deck().dayStart); clearEstimateCache();
  debugLog('sync-apply','apply');
  // The storage/cache is already current. Keep the card DOM, typed input, preview,
  // timestamps, audio showing and undo marker until the learner takes an action.
  if (replace) render();
  else if (state.view === 'cards') refreshSyncedCards();
  else if (state.view === 'ff' && state.ffcur) { topStat(); updateCounts(); }
  // Redrawing would judge and save a half-typed answer, because the input loses the focus.
  else if (document.activeElement?.matches?.('input[data-test-cell]')) updateCounts();
  else render();
}
