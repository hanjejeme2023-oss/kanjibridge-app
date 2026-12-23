import { t } from '../i18n/index.js';
import { $ } from './dom.js';
import { S } from './storage.js';
import { state } from './state.js';
import { localDay } from './views/cards.js';
import { render } from './nav.js';
import { resetSrs } from './srs/reset.js';
import { clearEstimateCache } from './srs/estimate.js';
import { dropPairsRound } from './views/pairs.js';
import { openResetDialog } from './ui/reset-dialog.js';

function setAbout(open){$('#aboutpanel').classList.toggle('hidden',!open);$('#about').setAttribute('aria-expanded',open);
  if(open)$('#aboutpanel').scrollIntoView({block:'nearest'})}

function initAbout(){
$('#about').onclick=()=>setAbout($('#aboutpanel').classList.contains('hidden'));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#aboutpanel').classList.contains('hidden')){setAbout(false);$('#about').focus()}});
}

// Storage writes only: the engine stages them and commits them as one (PR #10 H2).
function eraseRecords(){
  S.set('kb_srs',{});S.set('kb_custom',[]);S.set('kb_newtoday',{date:localDay(),ids:[]});S.set('kb_rules',{});S.set('kb_glyph',{});S.set('kb_ruletest',{});S.set('kb_glyphquiz',{});S.set('kb_unknown',[]);S.set('kb_read',[]);S.set('kb_ffcard',{});
  resetSrs(new Date());S.signal({ reset: true });
}
// What the page holds in memory, cleared only once the erased records are committed.
function redrawErased(){
  state.srs={};state.custom=[];state.rprog={};state.ruleResults={};state.gresults={};state.glyphOpened.clear();state.ffstats={};state.ffbatch=null;state.ffcur=null;state.ffprev=null;state.ffflipped=false;state.readIds.clear();state.doneToday=0;state.newToday={date:localDay(),ids:[]};
  clearEstimateCache();dropPairsRound();state.screen='cards';state.practice=null;state.guess='';
  state.cur=null;state.flipped=false;render();
}

// The sync engine holds the records while the copy is made and verified (D104).
function initReset(syncReady){
state.armed=false;
$('#reset').onclick=()=>{
  if(!state.armed){state.armed=true;$('#reset').textContent=t('footer.reset_confirm');setTimeout(()=>{state.armed=false;$('#reset').textContent=t('footer.reset')},3000);return}
  state.armed=false;$('#reset').textContent=t('footer.reset');
  openResetDialog(async close=>(await syncReady).resetRecords(eraseRecords,()=>{close();redrawErased();}));
};
}

export { setAbout, initAbout, initReset };
