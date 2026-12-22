// Refresh the current screen after remote data is materialized, without reloading the page.
import { S } from './storage.js';
import { state } from './state.js';
import { model } from './data/instance.js';
import { cleanFFStats, cleanRuleProgress, cleanTestResults } from './lib/results.js';
import { syncMute, syncAuto, stopSpeech } from './ui/speech.js';
import { clearEstimateCache } from './srs/estimate.js';
import { setDayStart } from './srs/day.js';
import { deck } from './srs/config.js';
import { render } from './nav.js';
import { $$ } from './dom.js';

export function refreshSyncedState() {
  const list = key => { const v = S.get(key,[]); return Array.isArray(v) ? v : []; };
  state.custom = [...new Set(list('kb_custom').filter(id => model.ALL_WORD_IDS.has(id)))];
  state.readIds = new Set(list('kb_read').filter(id => model.PASSAGE_IDS.has(id)));
  state.rprog = cleanRuleProgress(S.get('kb_rules',{}));
  state.ruleResults = cleanTestResults(S.get('kb_ruletest',{}));
  state.gresults = cleanTestResults(S.get('kb_glyphquiz',{}),model.GLYPH_IDS);
  state.ffstats = cleanFFStats(S.get('kb_ffcard',{}));
  state.targetRaw = S.get('kb_target','vi');
  state.target = ['vi','zh','both'].includes(state.targetRaw) ? state.targetRaw : 'vi';
  $$('#target button').forEach(b => b.classList.toggle('on',b.dataset.t===state.target));
  state.mute = S.get('kb_mute',false); state.autoplay = S.get('kb_auto',true);
  syncMute(); syncAuto(); stopSpeech(); setDayStart(deck().dayStart); clearEstimateCache();
  state.cur = null; state.flipped = false; state.guess = ''; state.undone = null; state.ffUndone = null;
  state.ffbatch = null; state.ffcur = null; state.ffprev = null; state.ffflipped = false;
  render();
}
