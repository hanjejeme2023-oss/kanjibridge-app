import { localeMeta, t } from '../../i18n/index.js';
import { $, $$, esc } from '../dom.js';
import { ffExampleRow, orderedFFPool } from '../lib/ff.js';
import { cleanFFStats } from '../lib/results.js';
import { S } from '../storage.js';
import { state } from '../state.js';
import { model } from '../data/instance.js';
import { stopSpeech, spk } from '../ui/speech.js';
import { toast } from '../ui/toast.js';
import { keepUndoVisible, undoSlotHtml, undoneTagHtml } from '../ui/undoButton.js';
import { cancelChunks, renderChunked, ensureChunk } from '../ui/chunks.js';
import { markedTarget, translationMarkup, intervalLabel, performUndo, undoAvailable } from './cards.js';
import { gradeWithHistory, preview, pruneHistory } from '../srs/index.js';
import { parseKey } from '../srs/store.js';
import { batchPosition, batchStatus, batchWarning, ffLearnedToday, markGraded, nextBatchSize, startBatch, waitingCount, BATCH_SIZE } from '../srs/learn.js';
import { updateCounts, render, switchView } from '../nav.js';

function ffLine(row){const reading=row.reading?(row.meaning&&!/^（.*）$/.test(row.reading)?t('ff.reading_paren',{r:row.reading}):row.reading):'';
  return `<div><b>${esc({ja:()=>t('lang.short_ja'),ko:()=>t('lang.short_ko'),zh:()=>t('lang.short_zh'),vi:()=>t('lang.short_vi')}[row.lang]())}</b>${esc(row.meaning)}${reading?`<span class="ff-reading">${esc(reading)}</span>`:''}</div>`}

function ffExampleMarkup(f,lang){const x=ffExampleRow(model.EXAMPLES,f.id,lang);if(!x)return'';
  return `<div class="example"><div class="small sub">${esc(lang==='zh'?t('lang.zh'):t('lang.vi'))}</div><div class="${lang==='zh'?'zh':''}">${markedTarget(x)}</div>${lang==='zh'?`<div>${esc(x.pinyin)}</div>`:''}<div class="translation">${translationMarkup(x)}</div></div>`;
}

function ffExamples(f,onlyLang=null){const langs=onlyLang?[onlyLang]:['zh','vi'],rows=langs.map(lang=>ffExampleMarkup(f,lang)).filter(Boolean);return rows.length?`<div class="examples">${rows.join('')}</div>`:''}

function ffPool(lang){return orderedFFPool(model.FF,lang,state.ffstats)}

const now=()=>Date.now();
const num=n=>Number(n).toLocaleString(localeMeta().numberLocale);
// The Learn mode keeps no round of its own: a batch is a list of card keys (srs/learn.js).
function resetLearn(){state.ffbatch=null;state.ffcur=null;state.ffflipped=false;state.ffprev=null;state.ffUndone=null}
function startFFRound(){resetLearn()}

function syncFFControls(labelsOnly=false){
  if(!labelsOnly){
  $$('#ffmode button').forEach(b=>b.classList.toggle('on',b.dataset.m===state.ffmode));
  $('#fffilter').style.display=state.ffmode==='list'?'flex':'none';$('#fflang').style.display=state.ffmode==='cards'?'flex':'none';
  $$('#fffilter button').forEach(b=>b.classList.toggle('on',b.dataset.f===state.fff));
  $$('#fflang button').forEach(b=>b.classList.toggle('on',b.dataset.l===state.fflang));
  }
  $('#ffhelp').textContent=state.ffmode==='list'?t('ff.help'):'';
}

function ffTile(f){const o=state.ffopen.has(f.id);return `<div class="tile ${o?'open':''}" data-w="${f.id}" role="button" tabindex="0" aria-expanded="${o}">
    <div class="w han">${esc(f.w)}</div><div class="l">${f.rows.filter(row=>!row.trap).map(ffLine).join('')}</div>
    ${o?`<div class="trap">${f.rows.filter(row=>row.trap).map(ffLine).join('')}</div>${ffExamples(f)}`:`<div class="hint">${esc(t('ff.hint'))}</div>`}</div>`}

function bindFFTiles(root){root.querySelectorAll('.tile').forEach(b=>{const toggle=()=>toggleFFTile(b.dataset.w);
    b.onclick=toggle;b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle()}}})}

function toggleFFTile(id){state.ffopen.has(id)?state.ffopen.delete(id):state.ffopen.add(id);
  const old=$(`#fflist .tile[data-w="${id}"]`),f=model.FF_BY_ID.get(id);
  if(old&&f){const t=document.createElement('template');t.innerHTML=ffTile(f);bindFFTiles(t.content);const tile=t.content.firstElementChild;old.replaceWith(tile);tile.focus();return}
  renderFF();const next=$(`#fflist .tile[data-w="${id}"]`);if(next)next.focus()}

function renderFFList(){
  const list=model.FF.filter(f=>state.fff==='all'||f.traps.includes(state.fff));$('#fflist').className='tiles';
  renderChunked('ff',$('#fflist'),'',list,ffTile,bindFFTiles);
}

// The false-friend card face (§7.1), also used by the Cards tab for graduated cards.
function ffFace(f,lang,flipped,extra=''){
  const target=f.rows.find(row=>row.lang===lang&&row.trap),others=f.rows.filter(row=>row.lang!==lang);
  return `<div class="giant han">${esc(f.w)}</div>
    ${flipped?`<div class="back-line">${target?ffLine(target):''}${target?spk(lang==='zh'?f.word.z:target.reading,lang):''}</div>${ffExamples(f,lang)}${extra}`:
      `<div class="front-lines">${others.map(ffLine).join('')}</div><div class="hint">${esc(t('ff.hint'))}</div>`}`}

function ffRateRow(previews){return `<div class="rate">${['cards.rate_again','cards.rate_hard','cards.rate_ok','cards.rate_easy'].map((key,i)=>`<button class="pill" data-ff-r="${i}"><span class="key">${i+1}</span>${esc(t(key))}<small>${esc(previews?intervalLabel(previews[i]):'')}</small></button>`).join('')}</div>`}

const learnWarning=lang=>batchWarning(lang,new Date(now()))?`<div style="font-size:13px;color:var(--wrong);margin-top:10px">${esc(t('ff.batch_warning'))}</div>`:'';

// "N words come back in a few minutes": every word of the language that waits for its step, also from earlier batches.
function waitingLine(lang){const n=waitingCount(lang,now());return n?`<p class="sub">${esc(t('ff.again_soon',{n:num(n)}))}</p>`:''}

function learnButton(lang){const n=nextBatchSize(lang,model.FF,state.ffstats,now());
  if(n)return `<div><button class="pill dark" id="ffstart" style="margin-top:16px">${esc(t('ff.learn_batch',{n:num(n)}))}</button></div>${learnWarning(lang)}`;
  return waitingCount(lang,now())?learnWarning(lang):`<div class="sub" style="margin-top:12px">${esc(ffPool(lang).length?t('ff.all_learned'):t('ff.empty'))}</div>`}

function bindLearnStart(lang){const b=$('#ffstart');if(!b)return;
  b.onclick=()=>{const batch=startBatch(lang,{entries:model.FF,stats:state.ffstats,now:new Date(now()),size:BATCH_SIZE});if(!batch)return;
    state.ffbatch=batch;state.ffcur=null;state.ffflipped=false;state.ffprev=null;state.ffUndone=null;renderFF();updateCounts()}}

// Stage 3.1 (D59): the undo button is at the left edge of every Learn screen; it has no height of its own.
const UNDONE_TAG='display:inline-block;font-size:12px;color:var(--sub);border:1px solid var(--line);border-radius:999px;padding:2px 10px;margin-bottom:18px';

function renderFFLearn(){const box=$('#fflist'),lang=state.fflang;box.className='';pruneHistory(now());
  const undoHtml=undoSlotHtml('undo-ff',undoAvailable('ff'),'ff'),put=html=>{box.innerHTML=html;$('#undo-ff').onclick=performUndo};
  if(!state.ffbatch||state.ffbatch.lang!==lang){
    const left=nextBatchSize(lang,model.FF,state.ffstats,now());
    put(`<div class="done">${undoHtml}<p class="sub" style="font-size:20px">${esc(t('ff.learned_today',{n:num(ffLearnedToday(lang,new Date(now())))}))}</p>${left?'':waitingLine(lang)}${learnButton(lang)}</div>`);bindLearnStart(lang);return}
  const st=batchStatus(state.ffbatch.keys,now());
  if(!state.ffflipped)state.ffcur=st.next;
  if(!state.ffcur){
    put(`<div class="done">${undoHtml}<h2>${esc(t('ff.batch_done'))}</h2>${waitingLine(lang)}${learnButton(lang)}</div>`);bindLearnStart(lang);return}
  const k=parseKey(state.ffcur),f=model.FF_BY_ID.get(k.wordId);if(!f){state.ffcur=null;renderFFLearn();return}
  const progress=`<div class="sub small" style="text-align:center;margin-bottom:14px">${undoHtml}${esc(t('ff.batch_progress',{b:num(state.ffbatch.b),i:num(batchPosition(state.ffbatch)),n:num(st.total)}))}</div>`;
  const tag=state.ffUndone===state.ffcur?`<div><span style="${UNDONE_TAG}">${undoneTagHtml()}</span></div>`:'';
  put(`${progress}<div class="ff-card" data-ff-card="${f.id}" role="button" tabindex="0">${tag}${ffFace(f,lang,state.ffflipped,ffRateRow(state.ffprev))}</div>`);
  const card=$('[data-ff-card]');
  if(!state.ffflipped){card.onclick=flipFFCard;card.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();flipFFCard()}};state.ffShownAt=state.ffShownAt||now()}
  $$('[data-ff-r]').forEach(b=>b.onclick=e=>{e.stopPropagation();rateFFLearn(+b.dataset.ffR)})}

function flipFFCard(){if(state.ffflipped||!state.ffcur)return;state.ffRevealAt=now();state.ffprev=preview(state.ffcur,new Date(state.ffRevealAt));state.ffflipped=true;renderFF()}

function rateFFLearn(index){if(!state.ffflipped||!state.ffcur)return;stopSpeech();const key=state.ffcur,k=parseKey(key);
  const clicked=now();
  const result=gradeWithHistory(key,index+1,{now:new Date(state.ffRevealAt),clickedAt:new Date(clicked),duration:(clicked-(state.ffShownAt||state.ffRevealAt))/1000,ff:{batch:state.ffbatch}});
  if(state.ffbatch)markGraded(state.ffbatch,key);
  state.ffstats=result.stats; // the miss / ok counts (kb_ffcard) are written with the grade
  state.ffflipped=false;state.ffcur=null;state.ffprev=null;state.ffShownAt=0;state.ffUndone=null;renderFF();updateCounts();keepUndoVisible('undo-ff')}

// ↶ of a Learn grade (§4.5, D62): opens False friends → Learn → that language, with the batch of that moment and the answer side.
function showLearnUndone(done){const batch=done.batch,k=parseKey(done.key);
  if(done.stats)state.ffstats=done.stats;
  if(!batch){resetLearn();toast(t('common.undone'));render(true);return}
  state.ffmode='cards';state.fflang=batch.lang||k.lang;
  state.ffbatch=batch;state.ffcur=done.key;state.ffflipped=true;state.ffUndone=done.key;
  const at=now();state.ffRevealAt=at;state.ffShownAt=at;state.ffprev=preview(done.key,new Date(at));
  switchView('ff',true);keepUndoVisible('undo-ff')}

function renderFF(preserve=false){cancelChunks('ff');syncFFControls();state.ffmode==='cards'?renderFFLearn():renderFFList()}

function showFFWord(wordId){state.ffmode='list';state.fff='all';state.ffopen=new Set([wordId]);state.view='ff';stopSpeech();$$('#nav button').forEach(x=>x.classList.toggle('on',x.dataset.v==='ff'));$$('main>section').forEach(s=>s.classList.toggle('hidden',s.id!=='v-ff'));render();ensureChunk('ff',model.FF.findIndex(f=>f.id===wordId));const tile=$(`#fflist .tile[data-w="${wordId}"]`);if(tile)tile.focus()}

function initFF(){
state.ffmode='list';
state.fff='all';
state.fflang='zh';
state.ffopen=new Set();
state.ffstats=cleanFFStats(S.get('kb_ffcard',{}));
state.ffbatch=null;state.ffcur=null;state.ffprev=null;state.ffUndone=null;
state.ffflipped=false;
$$('#ffmode button').forEach(b=>b.onclick=()=>{state.ffmode=b.dataset.m;renderFF();updateCounts()});
$$('#fffilter button').forEach(b=>b.onclick=()=>{state.fff=b.dataset.f;renderFF();updateCounts()});
$$('#fflang button').forEach(b=>b.onclick=()=>{state.fflang=b.dataset.l;resetLearn();renderFF();updateCounts()});
}

export { ffLine, ffExampleMarkup, ffExamples, ffFace, ffRateRow, ffPool, startFFRound, resetLearn, syncFFControls, ffTile, bindFFTiles, toggleFFTile, renderFFList, flipFFCard, rateFFLearn, showLearnUndone, renderFF, showFFWord, initFF };
