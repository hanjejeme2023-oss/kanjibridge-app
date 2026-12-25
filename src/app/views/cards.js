// The Cards tab: today's study (docs/STAGE3_SPEC.md §6). Scheduling lives in ../srs/ (no DOM there).
import { localeMeta, t, tHtml } from '../../i18n/index.js';
import { $, $$, esc } from '../dom.js';
import { judge } from '../lib/judge.js';
import { exampleKey, splitJa } from '../lib/ja-mark.js';
import { bestDiff, syllables } from '../lib/diff.js';
import { toneHint } from '../lib/tone.js';
import { S } from '../storage.js';
import { debugLog } from '../debug.js';
import { state } from '../state.js';
import { model } from '../data/instance.js';
import { jr, kr } from '../lib/word.js';
import { ruleTags } from '../ui/ruleTags.js';
import { langName, onVoicesChange, pickVoice, speak, stopSpeech, spk } from '../ui/speech.js';
import { hideToast, toast, toastAction } from '../ui/toast.js';
import { keepUndoVisible, setUndoButton, undoSlotHtml, undoneTagHtml } from '../ui/undoButton.js';
import { ffFace } from './ff.js';
import { clearUnknown } from './read.js';
import { render, switchView, updateCounts } from '../nav.js';
import {
  addExtraNew, canUndo, gradeWithHistory, knownList, knownWithHistory, listeningOn, newPerDay, setListening, preview, pruneHistory, removeStep, restoreKnown,
  setNewPerDay, skippedList, skipWithHistory, todayQueue, togetherQueue, undo, undoSkip, daysLeft,
} from '../srs/index.js';
import { bumpUi, cardsOf, getCard, getUi, MINUTE, parseKey, setWordFilter } from '../srs/store.js';
import { configure, fullOrder } from '../srs/context.js';
import { soundParts } from '../lib/sound-only.js';
import { isMastered } from '../srs/scheduler.js';
import { runMigration } from '../srs/migrate.js';
import { introduce, moreReviewsNote } from '../srs/today.js';
import { dayKey, dayStart, nextDayStart } from '../srs/day.js';
import { openDeckOptions } from './deck-options.js';
import { setDayStart } from '../srs/day.js';
import { deck as deckOptions, NEW_PER_DAY_CHOICES } from '../srs/config.js';
import { estimateDay, estimateToday } from '../srs/estimate.js';
import { showLearnUndone } from './ff.js';

const DAY=86400000;
const PRACTICE_SIZE=20;
const LANG_ORDER=['vi','zh'];
const TARGETS=['vi','zh','both'];

// Inline styles for the new elements (no new CSS rules; the look follows the approved screenshots).
const ST={
  links:'display:flex;gap:18px;justify-content:center;margin-top:18px',
  link:'background:none;border:none;color:var(--sub);font-size:13px;text-decoration:underline;text-underline-offset:3px;cursor:pointer;padding:4px',
  tag:'display:inline-block;font-size:12px;color:var(--sub);border:1px solid var(--line);border-radius:999px;padding:2px 10px;margin-bottom:18px',
  other:'margin-top:14px;font-size:14px;color:var(--sub);display:flex;gap:16px;justify-content:center;flex-wrap:wrap',
  otherLabel:'font-weight:500;margin-right:4px',
  wrongSyl:'text-decoration:underline',
  row:'display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:22px',
  warn:'font-size:13px;color:var(--wrong);margin-top:10px',
  play:'width:96px;height:96px;border-radius:50%;border:1px solid var(--line);background:var(--paper);color:var(--accent,#2f3a9a);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;margin:6px 0 18px',
  settings:'flex-basis:100%;display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center',
  ctl:'display:inline-flex;gap:8px;align-items:center;font-size:13px;color:var(--sub);white-space:nowrap',
  select:'font:inherit;font-size:13px;border:1px solid var(--line);border-radius:999px;padding:2px 8px;background:var(--paper);color:var(--ink)',
  goal:'flex-basis:100%;display:flex;flex-wrap:wrap;gap:2px 16px;font-size:13px;color:var(--sub)',
  list:'max-width:520px;margin:0 auto;text-align:left',
  listRow:'display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)',
  listHead:'font-weight:600;margin:0 0 4px',
  listButton:'padding:6px 14px;font-size:13px;flex:none',
};

const now=()=>Date.now();
const num=n=>Number(n).toLocaleString(localeMeta().numberLocale);
const word=id=>model.WORD_BY_ID.get(id);
const langsOf=target=>target==='both'?LANG_ORDER:[target==='zh'?'zh':'vi'];
const typeLabel=type=>({r:()=>t('cards.type_r'),l:()=>t('cards.type_l'),f:()=>t('cards.type_f')})[type]();

// app v2's local calendar date; Reset still writes kb_newtoday with it (§3.2).
function localDay(){const d=new Date(),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`}

function customWords(){return state.custom.map(id=>model.WORD_BY_ID.get(id)).filter(Boolean)}

// The card deck plus words added from Reading (used by the Reading view, as in app v2).
function deck(){const seen=new Set(model.WORDS.map(w=>w.id));return model.WORDS.concat(customWords().filter(w=>!seen.has(w.id)))}

function hasReading(id,lang){const w=word(id);return !!w&&(lang==='zh'?!!w.p:!!w.v)}

// ---------- counts ----------

function queueOf(lang){return todayQueue(lang,{now:now()})}
function currentQueue(){return state.target==='both'?togetherQueue({now:now(),last:state.lastLang}):queueOf(langsOf(state.target)[0])}
function deckSize(lang){return fullOrder(lang).length}
// An unknown stored kb_target (corrupt storage) keeps app v2's nav count (words with both readings, parity P4);
// the Cards view itself treats it as Vietnamese. A click on a language button makes the target valid again.
function cardsCount(){if(!TARGETS.includes(state.targetRaw))return deck().filter(w=>w.v&&w.p).length;
  return langsOf(state.target).reduce((sum,lang)=>sum+deckSize(lang),0)}
function masteredCount(lang){return Object.entries(cardsOf(lang)).filter(([id,arr])=>id.endsWith(':r')&&hasReading(id.slice(0,-2),lang)&&isMastered(arr)).length}
function bothLearned(){const zh=cardsOf('zh'),vi=cardsOf('vi');return Object.entries(zh).filter(([id,arr])=>id.endsWith(':r')&&isMastered(arr)&&vi[id]&&isMastered(vi[id])).length}

// §6.1 header (D33): the selected language only (Together: both summed).
function topStat(){const langs=langsOf(state.target);
  const due=langs.reduce((sum,lang)=>sum+queueOf(lang).length,0),learned=langs.reduce((sum,lang)=>sum+masteredCount(lang),0),total=langs.reduce((sum,lang)=>sum+deckSize(lang),0);
  $('#topstat').textContent=t('header.topstat',{due:num(due),learned:num(learned),total:num(total)})}

// ---------- toolbar (§6.2) ----------

function syncTargetButtons(){const left={vi:queueOf('vi').length,zh:queueOf('zh').length};left.both=left.vi+left.zh;
  $$('#target button').forEach(b=>{const n=left[b.dataset.t],c=b.querySelector('.tabcount');b.classList.toggle('on',b.dataset.t===state.target);
    if(c)c.textContent=n?num(n):'';
    if(n)b.setAttribute('aria-label',t('cards.target_count_label',{lang:t(b.dataset.t==='both'?'lang.both':b.dataset.t==='zh'?'lang.zh':'lang.vi'),n:num(n)}));else b.removeAttribute('aria-label')})}

function selectHtml(kind,lang,value,options,label){return `<select data-srs-set="${kind}" data-lang="${lang}" aria-label="${esc(label)}" style="${ST.select}">${options.map(([v,text])=>`<option value="${v}"${String(v)===String(value)?' selected':''}>${esc(text)}</option>`).join('')}</select>`}

function settingsHtml(){const langs=state.target==='both'?['zh','vi']:langsOf(state.target),together=langs.length>1;
  const short=lang=>together?`${esc(t(lang==='zh'?'lang.short_zh':'lang.short_vi'))} `:'';
  const perDay=langs.map(lang=>`${short(lang)}${selectHtml('new',lang,newPerDay('main',lang),[...new Set([...NEW_PER_DAY_CHOICES,newPerDay('main',lang)])].sort((a,b)=>a-b).map(n=>[n,num(n)]),t('cards.new_per_day_label'))}`).join(' ');
  const minutes=langs.reduce((sum,lang)=>sum+estimateDay(lang,newPerDay('main',lang),{now:now()}),0);
  const listen=langs.map(lang=>`${short(lang)}${selectHtml('listen',lang,listeningOn(lang)?'on':'off',[['on',t('cards.listen_on')],['off',t('cards.listen_off')]],t('cards.listen_setting_label',{lang:langName(lang)}))}`).join(' ');
  const open=`<button class="pill" type="button" id="open-deck" aria-label="${esc(t('deck.title'))}" style="font-size:13px;padding:3px 10px">${esc(t('deck.open'))}</button>`;
  // Pair the button with the shorter control on narrow screens.
  return `<span style="${ST.ctl}">${esc(t('cards.new_per_day'))} ${perDay}</span>
    <span style="${ST.ctl}">· ${esc(t('cards.estimate_day',{m:num(minutes)}))}${together?open:''}</span>
    <span style="${ST.ctl}">${esc(t('cards.listen_setting'))} ${listen}</span>${together?'':open}`}


function renderSettings(){const box=$('#srssettings');if(!box)return;
  const focused=document.activeElement&&box.contains(document.activeElement)?[document.activeElement.dataset.srsSet,document.activeElement.dataset.lang]:null;
  box.innerHTML=settingsHtml();
  box.querySelector('#open-deck').onclick=()=>openDeckOptions(()=>{
    if(state.cur&&state.flipped&&state.screen==='cards')state.previews=preview(state.cur.key,state.revealAt);
    refreshCards();
  });
  box.querySelectorAll('select[data-srs-set="new"]').forEach(s=>s.onchange=()=>{setNewPerDay('main',s.dataset.lang,Number(s.value));refreshCards()});
  box.querySelectorAll('select[data-srs-set="listen"]').forEach(s=>s.onchange=()=>{setListening(s.dataset.lang,s.value==='on');listeningChanged();refreshCards()});
  if(focused){const again=box.querySelector(`select[data-srs-set="${focused[0]}"][data-lang="${focused[1]}"]`);if(again)again.focus({preventScroll:true})}}

// D43: the queue follows the listening setting at once. An open card stays (no second showing, no second sound) while it is
// in the queue; a listening card that has just been turned off goes, also from its answer side.
function listeningChanged(){const cur=state.cur;if(state.screen==='cards'&&cur&&cur.type==='l'&&!listeningOn(cur.lang)){state.cur=null;state.flipped=false}}

// §5.5: a voice arrived after the start. The toolbar and the counts follow at once; a card that is open stays untouched
// (an answer being typed is not lost), and the listening card comes next, or now when nothing else is open.
function voicesChanged(){
  if(state.view==='cards'){const q=currentQueue(),cur=state.cur;
    if(state.screen==='cards'&&(!cur||!state.flipped&&!q.some(i=>i.key===cur.key)))renderCards();else renderToolbar(q)}
  topStat();updateCounts()}

function listsLinkText(){const langs=langsOf(state.target),known=langs.reduce((sum,lang)=>sum+knownList(lang).length,0),skipped=langs.reduce((sum,lang)=>sum+skippedList(lang,now()).length,0);
  const parts=[known?t('cards.known_link',{n:num(known)}):'',skipped?t('cards.skipped_link',{n:num(skipped)}):''];
  return parts[0]&&parts[1]?t('cards.lists_link',{known:parts[0],skipped:parts[1]}):parts[0]||parts[1]}

// D114: how long until the last new word, per language, at the daily number chosen above.
function renderDaysLeft(){const line=$('#daysleft');if(!line)return;
  const langs=state.target==='both'?['zh','vi']:langsOf(state.target),together=langs.length>1;
  const left=langs.map(lang=>({lang,...daysLeft(lang,newPerDay('main',lang))})).filter(x=>x.days>0)
    .map(x=>`<span>${together?`${esc(t(x.lang==='zh'?'lang.short_zh':'lang.short_vi'))} `:''}${esc(t('cards.days_left',{d:num(x.days),n:num(x.words)}))}</span>`);
  line.innerHTML=left.join('');line.style.display=left.length?'':'none'}

function renderListsLink(){const link=$('#srslink');if(!link)return;const text=listsLinkText();link.textContent=text;link.style.display=text?'':'none'}

// Stage 3.1 (D59): the undo button is always there; greyed when there is nothing to undo, in practice and in the lists.
let undoTimer=null;
function undoEnabled(){return state.screen!=='practice'&&state.screen!=='lists'&&canUndo(now())}
// The one check of the button and of ⌘Z / Ctrl+Z (S1 of the gate): Learn ('ff') has no practice or lists screen.
function undoAvailable(place){return place==='ff'?canUndo(now()):undoEnabled()}
function renderUndo(){setUndoButton('undo-cards',undoEnabled());
  // At 04:00 the history of the day ends: grey the button then, also when nobody touches the page.
  clearTimeout(undoTimer);undoTimer=setTimeout(()=>{if(state.view==='cards')renderUndo()},Math.max(1000,nextDayStart(now())-now()+500))}

function renderToolbar(q){syncTargetButtons();renderSettings();renderDaysLeft();renderListsLink();renderUndo();
  $('#queueinfo').textContent=q.length&&state.screen==='cards'?t('cards.queue',{n:q.length,m:estimateToday(q)}):'';
  const total=q.length+state.doneToday;$('#prog').style.width=(total?state.doneToday/total*100:100)+'%'}

// ---------- intervals (§6.4) ----------

function intervalLabel(ms){const minutes=ms/MINUTE,days=ms/DAY,one=n=>n.toLocaleString(localeMeta().numberLocale,{minimumFractionDigits:1,maximumFractionDigits:1});
  if(minutes<60)return t('cards.interval_min',{n:num(Math.max(1,Math.round(minutes)))});
  if(ms<DAY)return t('cards.interval_hours',{n:num(Math.round(ms/3600000))});
  if(days<30)return t('cards.interval_days',{n:num(Math.round(days))});
  if(days<365)return t('cards.interval_months',{n:one(days/30)});
  return t('cards.interval_years',{n:one(days/365)})}

function ivLabel(index){return state.previews?intervalLabel(state.previews[index]):''}

// ---------- card faces ----------

function markedTarget(x){return `${esc(x.sentence.slice(0,x.start))}<mark>${esc(x.sentence.slice(x.start,x.start+x.len))}</mark>${esc(x.sentence.slice(x.start+x.len))}`}
// D91: the Japanese translation marks the part for the target word; without a valid entry it stays plain text.
function translationMarkup(x){const parts=splitJa(x.translation,model.JA_SPANS.get(exampleKey(x)));
  return parts?`${esc(parts[0])}<mark data-ja>${esc(parts[1])}</mark>${esc(parts[2])}`:esc(x.translation)}

function cardExample(w,lang){const x=model.EXAMPLES.get(`${w.id}:${lang}:card`);if(!x)return'';
  return `<div class="example"><div class="small sub">${esc(lang==='zh'?t('lang.zh'):t('lang.vi'))}</div><div class="${lang==='zh'?'zh':''}">${markedTarget(x)}</div>${lang==='zh'?`<div>${esc(x.pinyin)}</div>`:''}<div class="translation">${translationMarkup(x)}</div></div>`}

function cardExamples(w,showVi,showZh){const rows=[showZh?cardExample(w,'zh'):'',showVi?cardExample(w,'vi'):''].filter(Boolean);return rows.length?`<div class="examples">${rows.join('')}</div>`:''}

function cardTag(item){const undone=state.undone===item.key&&state.screen==='cards'?[undoneTagHtml()]:[];
  const tags=[item.type==='l'?t('cards.listen_tag',{lang:langName(item.lang)}):'',state.screen==='practice'?t('cards.practice_tag'):''].filter(Boolean);
  const all=undone.concat((tags.length||state.target!=='both'?tags:[t('cards.lang_tag',{lang:langName(item.lang)})]).map(esc));
  if(getCard(item.key)?.[9]===1)all.push(esc(t('deck.leech')));
  return all.length?`<div>${all.map(html=>`<span style="${ST.tag}">${html}</span>`).join(' ')}</div>`:''}

function frontHead(w){return `<div class="giant han">${esc(w.j)}</div>
    ${w.h!==w.j?`<div class="alt">${esc(t('cards.korean_hanja',{h:w.h}))}</div>`:''}
    <div class="readings"><span>${esc(jr(w))}</span><span class="ko">${esc(kr(w))}</span></div>`}

function frontLinks(){return state.screen==='practice'
  ?`<div style="${ST.links}"><button type="button" data-srs-act="end-practice" style="${ST.link}">${esc(t('cards.practice_end'))}</button></div>`
  :`<div style="${ST.links}"><button type="button" data-srs-act="known" style="${ST.link}">${esc(t('cards.already_know'))}</button><button type="button" data-srs-act="skip" style="${ST.link}">${esc(t('cards.skip_today'))}</button></div>`}

function answerOf(w,lang){return lang==='zh'?w.p:w.v}

function diffHtml(typed,w,lang){const best=bestDiff(typed,lang==='zh'?[w.p]:[w.v,...(w.va||[])],lang);if(!best)return esc(typed);
  // D69: when the whole answer is judged correct, every syllable is shown as correct (also typed without spaces or tone marks).
  const whole=(lang==='vi'?judge(typed,'vi',[w.v],w.va||[]):judge(typed,'zh',[w.p]))==='ok';
  const mine=best.diff.typed.map(p=>{const ok=whole||p.ok;return `${esc(p.sep)}<span class="${ok?'ok':'ng'}"${ok?'':` style="${ST.wrongSyl}"`}>${esc(p.text)}</span>`}).join('');
  const right=best.diff.answer.map(p=>`${esc(p.sep)}${whole||p.ok?esc(p.text):`<b>${esc(p.text)}</b>`}`).join('');
  return `${mine} → ${right}`}

function otherLanguage(w,lang){if(lang==='vi')return w.p?`<div style="${ST.other}"><span><b style="${ST.otherLabel}">${esc(t('lang.short_zh'))}</b><span class="zh">${esc(w.z)}</span> ${esc(w.p)}</span></div>`:'';
  return w.v?`<div style="${ST.other}"><span><b style="${ST.otherLabel}">${esc(t('lang.short_vi'))}</b>${esc(w.v)}</span></div>`:''}

function rateRow(){if(state.screen==='practice')return `<div class="rate">
        <button class="pill" data-r="0"><span class="key">1</span>${esc(t('cards.rate_again'))}</button>
        <button class="pill" data-r="2"><span class="key">3</span>${esc(t('cards.rate_ok'))}</button>
      </div>`;
  return `<div class="rate">${['cards.rate_again','cards.rate_hard','cards.rate_ok','cards.rate_easy'].map((key,i)=>`<button class="pill" data-r="${i}"><span class="key">${i+1}</span>${esc(t(key))}<small>${esc(ivLabel(i))}</small></button>`).join('')}</div>`}

const PLAY_SVG='<svg viewBox="0 0 24 24" width="40" height="40" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
const sayOf=(w,lang)=>lang==='vi'?w.v:w.z;

function renderListenFront(item,w){const lang=item.lang;
  $('#cardbox').innerHTML=`<div class="stage" data-card="${esc(item.key)}">${cardTag(item)}
      <div class="answer-in">
        <div><button type="button" id="lplay" style="${ST.play}" aria-label="${esc(t('cards.listen_play'))}">${PLAY_SVG}</button></div>
        <div class="sub" style="margin-bottom:18px">${esc(t('cards.listen_prompt'))}</div>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button class="pill" type="button" id="lagain">${esc(t('cards.listen_play'))}<span class="key" style="margin:0 0 0 8px">Space</span></button><button class="pill dark" id="flip">${esc(t('cards.show_answer'))}<span class="key">Enter</span></button></div>
        ${frontLinks()}
      </div></div>`;
  const play=()=>{stopSpeech();speak(sayOf(w,lang),lang,null,true,true)};
  $('#lplay').onclick=play;$('#lagain').onclick=play;$('#flip').onclick=doFlip;bindActions();
  if(!state.played){state.played=true;play()}} // once per showing (showItem), not per re-render

// A graduated false-friend card in the Cards tab: the same face as in Learn (§7.1), four buttons with intervals.
function renderFFItem(item){const f=model.FF_BY_ID.get(item.wordId),back=state.flipped;
  const extra=`${rateRow()}${state.hardNote?`<div class="sub small" style="margin-top:12px">${esc(t('cards.hard_note'))}</div>`:''}`;
  $('#cardbox').innerHTML=`<div class="stage" data-card="${esc(item.key)}">${cardTag(item)}<div class="ff-card" data-ff-card="${esc(f.id)}">${ffFace(f,item.lang,back,extra)}</div>${back?'':`<div style="margin-top:22px"><button class="pill dark" id="flip">${esc(t('cards.show_answer'))}<span class="key">Enter</span></button></div>${frontLinks()}`}</div>`;
  if(back)$$('.rate button').forEach(b=>b.onclick=()=>rate(+b.dataset.r));else{$('#flip').onclick=doFlip;$('[data-ff-card]').onclick=doFlip}
  bindActions()}

function renderFront(item,w){const lang=item.lang;
  if(item.type==='f'){renderFFItem(item);return}
  if(item.type==='l'){renderListenFront(item,w);return}
  $('#cardbox').innerHTML=`<div class="stage" data-card="${esc(item.key)}">${cardTag(item)}${frontHead(w)}
      <div class="answer-in">
        ${lang==='vi'?`<label class="field"><span>${esc(t('lang.vi'))}</span><div class="tone-hint">${esc(toneHint('vi',[w.v]))}</div><input id="gvi" autocomplete="off" spellcheck="false" placeholder="${esc(t('cards.guess_placeholder'))}"></label>`
          :`<label class="field"><span>${esc(t('lang.zh_pinyin'))}</span><div class="tone-hint">${esc(toneHint('zh',[w.p],w.pt))}</div><input id="gzh" autocomplete="off" spellcheck="false" placeholder="${esc(t('cards.guess_placeholder'))}"></label>`}
        <div><button class="pill dark" id="flip">${esc(t('cards.show_answer'))}<span class="key">Enter</span></button></div>
        <div class="sub small">${esc(t('cards.no_tone_ok'))}</div>
        ${frontLinks()}
      </div></div>`;
  const input=$('#gvi')||$('#gzh');if(input){input.value=state.guess||'';if(import.meta.env.MODE!=='parity-test')input.enterKeyHint='go';input.focus()}
  $$('#cardbox input').forEach(i=>{i.oninput=()=>{i.dataset.typed='1'};i.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();doFlip()}}});
  $('#flip').onclick=doFlip;bindActions()}

// D117: for a word Japanese does not have, the answer side shows how each character's sound carries over.
function soundOnlyHtml(w,lang){const sounds=lang==='vi'?syllables(w.v,'vi'):syllables(w.p,'zh');
  const parts=soundParts(w,sounds.map(s=>s.text),model.CHAR_ON);if(!parts)return'';
  return `<div id="soundonly" style="margin-top:14px"><div class="small sub">${esc(t('cards.sound_only'))}</div><div style="${ST.other}">${parts.map(p=>`<span><span style="font-size:18px;color:var(--ink)">${esc(p.char)}</span> ${esc(p.on)} → ${esc(p.sound)}</span>`).join('')}</div></div>`}

function renderBack(item,w){const lang=item.lang,guess=state.guess;
  if(item.type==='f'){renderFFItem(item);return}
  const verdict=r=>r==='none'?'':r===null?`<div class="you sub">${esc(t('cards.no_input'))}</div>`:r==='ok'?`<div class="you ok">${esc(t('common.correct'))}</div>`:`<div class="you ng">${esc(answerOf(w,lang))}</div>`;
  const listening=item.type==='l';
  const yours=listening?'':guess?`<div class="you sub">${tHtml('cards.yours',{s:diffHtml(guess,w,lang)})}</div>`:'';
  const result=listening||state.undone===item.key?'none':lang==='vi'?judge(guess,'vi',[w.v],w.va||[]):judge(guess,'zh',[w.p]);
  const metaRule=lang==='vi'?ruleTags(w):'';
  const metaGlyph=w.z!==w.j?`<span class="tag off">${tHtml('cards.glyph_tag',{j:esc(w.j),h:`<span class="ko">${esc(w.h)}</span>`,z:`<span class="zh">${esc(w.z)}</span>`})}</span>`:'';
  const value=lang==='vi'?`${esc(w.v)}${spk(w.v,'vi')}`:`<span class="zh">${esc(w.z)}</span> ${esc(w.p)}${spk(w.z,'zh')}`;
  $('#cardbox').innerHTML=`<div class="stage" data-card="${esc(item.key)}">${cardTag(item)}${frontHead(w)}
    <div class="reveal">
      <div class="ans"><div><div class="lang">${esc(t(lang==='vi'?'lang.vi':'lang.zh'))}</div><div class="val">${value}</div>${yours}${verdict(result)}</div></div>
      ${otherLanguage(w,lang)}
      <div class="meta">${metaRule}${metaGlyph}</div>
      ${soundOnlyHtml(w,lang)}
      ${cardExamples(w,lang==='vi',lang==='zh')}
      ${rateRow()}
      ${state.hardNote&&state.screen!=='practice'?`<div class="sub small" style="margin-top:12px">${esc(t('cards.hard_note'))}</div>`:''}
      <div class="sub small" style="margin-top:14px">${[lang==='vi'?`<span class="key">V</span>${esc(t('cards.play_vi'))}`:'',lang==='zh'?`<span class="key">C</span>${esc(t('cards.play_zh'))}`:''].filter(Boolean).join(esc(t('cards.play_sep')))}</div>
      ${state.screen==='practice'?frontLinks():''}
    </div></div>`;
  $$('.rate button').forEach(b=>b.onclick=()=>rate(+b.dataset.r));bindActions()}

function bindActions(){$$('#cardbox [data-srs-act]').forEach(b=>b.onclick=()=>action(b.dataset.srsAct,b.dataset))}

// ---------- screens ----------

function renderDone(){const langs=langsOf(state.target),together=langs.length>1;
  const buttons=lang=>`<div style="${ST.row}"><button class="pill dark" data-srs-act="more" data-lang="${lang}">${esc(t('cards.more_new'))}</button><button class="pill" data-srs-act="practice" data-lang="${lang}">${esc(t('cards.practice'))}</button></div>${moreReviewsNote(lang,now())?`<div style="${ST.warn}">${esc(t('cards.more_warning'))}</div>`:''}`;
  const body=together
    ?`<h2>${esc(t('cards.done_title'))}</h2><p class="sub">${esc(t('cards.done_text'))}</p>${langs.map(lang=>`<p style="margin:26px 0 0;font-weight:600">${esc(t('cards.done_title_lang',{lang:langName(lang)}))}</p>${buttons(lang)}`).join('')}`
    :`<h2>${esc(t('cards.done_title_lang',{lang:langName(langs[0])}))}</h2><p class="sub">${esc(t('cards.done_text'))}</p>${buttons(langs[0])}`;
  $('#cardbox').innerHTML=`<div class="done">${body}<p class="sub small" style="margin-top:22px">${esc(t('cards.practice_note'))}</p><p class="sub small" style="margin-top:8px">${esc(t('cards.both_learned',{n:num(bothLearned())}))}</p></div>`;
  bindActions()}

function listRow(key,button,act){const k=parseKey(key),w=word(k.wordId);if(!w)return'';
  const answer=k.lang==='zh'?`<span class="zh">${esc(w.z)}</span> ${esc(w.p)}`:esc(w.v);
  return `<div style="${ST.listRow}"><span><span class="han" style="font-size:22px">${esc(w.j)}</span> <span class="sub">${answer}</span> <span class="sub small">· ${esc(typeLabel(k.type))}</span></span><button class="pill" style="${ST.listButton}" data-srs-act="${act}" data-key="${esc(key)}">${esc(button)}</button></div>`}

function renderLists(){const langs=langsOf(state.target),known=langs.flatMap(lang=>knownList(lang)),skipped=langs.flatMap(lang=>skippedList(lang,now()));
  $('#cardbox').innerHTML=`<div style="${ST.list}">
    ${known.length?`<h3 style="${ST.listHead}">${esc(t('cards.known_title'))}</h3>${known.map(key=>listRow(key,t('cards.known_restore'),'restore')).join('')}`:''}
    ${skipped.length?`<div style="${known.length?'margin-top:34px':''}"><h3 style="${ST.listHead}">${esc(t('cards.skipped_title',{n:num(skipped.length)}))}</h3><p class="sub small" style="margin:0 0 4px">${esc(t('cards.skipped_note'))}</p>${skipped.map(key=>listRow(key,t('common.undo'),'undo-skip')).join('')}</div>`:''}
    <div style="text-align:center;margin-top:28px"><button class="pill" data-srs-act="back">${esc(t('cards.known_back'))}</button></div></div>`;
  bindActions()}

// ---------- practice (§6.7): nothing is written ----------

// Reading cards, and listening cards while the language has them on and has a voice (D52, §5.5).
function practiceKeys(lang){const start=dayStart(now()),known=new Set(knownList(lang)),types=listeningOn(lang)&&pickVoice(lang)?['r','l']:['r'],rows=Object.entries(cardsOf(lang))
    .map(([id,arr])=>({wordId:id.slice(0,-2),type:id.slice(-1),arr}))
    .filter(({wordId,type,arr})=>types.includes(type)&&arr[7]>0&&hasReading(wordId,lang)&&!known.has(`${wordId}:${lang}:${type}`))
    .map(({wordId,type,arr})=>({key:`${wordId}:${lang}:${type}`,last:arr[7]*MINUTE,due:arr[0]}));
  const today=rows.filter(r=>r.last>=start).sort((a,b)=>a.last-b.last||a.key.localeCompare(b.key));
  const rest=rows.filter(r=>r.last<start).sort((a,b)=>a.due-b.due||a.key.localeCompare(b.key));
  return today.concat(rest).slice(0,PRACTICE_SIZE).map(r=>r.key)}

function startPractice(lang){const keys=practiceKeys(lang);if(!keys.length)return;state.practice={lang,keys};state.screen='practice';showItem(practiceItem(),'practice')}

function practiceItem(){const key=state.practice?.keys[0];if(!key)return null;const k=parseKey(key);return {key,wordId:k.wordId,lang:k.lang,type:k.type,kind:'practice'}}

// ---------- the current card ----------

function showItem(item,reason='queue'){debugLog('render-reset',reason);state.cur=item;state.undone=null;state.flipped=false;state.guess='';state.previews=null;state.hardNote=false;state.played=false;state.shownAt=now();state.revealAt=null;
  if(item&&item.kind==='new'&&state.screen==='cards')introduce(item.lang,item.wordId,now())}

function checkDay(){pruneHistory(now());const day=dayKey(now());if(state.day!==day){state.day=day;state.doneToday=0;
  // A changed day boundary (including synced deck options) must not close an active card.
  if(!state.cur){debugLog('render-reset','day');if(state.screen==='practice'){state.screen='cards';state.practice=null}state.flipped=false}}}

function renderCards(preserve=false){
  checkDay();
  if(!state.cur&&state.screen==='cards'){state.targetRaw=S.get('kb_target','vi');state.target=TARGETS.includes(state.targetRaw)?state.targetRaw:'vi'}
  const q=currentQueue();
  renderToolbar(q);
  if(state.screen==='lists'){renderLists();return}
  if(state.screen==='practice'){if(!state.cur){state.screen='cards';state.practice=null}else{renderCard();return}}
  if(!preserve&&(!state.cur||!q.some(i=>i.key===state.cur.key)&&!state.flipped))showItem(q[0]||null);
  if(!state.cur){$('#queueinfo').textContent='';renderDone();return}
  renderCard()}

function renderCard(){const item=state.cur,w=word(item.wordId);if(!w){state.cur=null;renderDone();return}
  state.flipped?renderBack(item,w):renderFront(item,w)}

// Incoming data updates chrome only while a card is active. A grade reads the
// latest stored state, then chooses the next card from the new queue.
function refreshSyncedCards(){
  if(state.cur)renderToolbar(currentQueue());else renderCards();
  topStat();updateCounts();
}

function refreshCards(){renderCards();topStat();updateCounts()}

function doFlip(){if(!state.cur||state.flipped)return;const item=state.cur,w=word(item.wordId);
  state.guess=(($('#gvi')||$('#gzh'))||{}).value||'';
  const right=item.type!=='r'?false:item.lang==='vi'?judge(state.guess,'vi',[w.v],w.va||[])==='ok':judge(state.guess,'zh',[w.p])==='ok';
  if(state.screen!=='practice'){
    if(right)clearUnknown(item.wordId);
    state.revealAt=now();state.previews=preview(item.key,new Date(state.revealAt));
    if(getUi().hardNote<5){state.hardNote=true;bumpUi('hardNote')}
  }
  state.flipped=true;renderCards();
  if(state.autoplay){stopSpeech();speak(item.lang==='vi'?w.v:w.z,item.lang,null,true)}}

function rate(index){if(!state.cur||!state.flipped)return;stopSpeech();const item=state.cur;
  if(state.screen==='practice'){if(index!==0&&index!==2)return;
    const rest=state.practice.keys.slice(1);state.practice.keys=index===0?rest.concat(item.key):rest;
    if(!state.practice.keys.length){state.screen='cards';state.practice=null;state.cur=null;refreshCards();return}
    showItem(practiceItem(),'practice');renderCards();return}
  const clicked=now();checkDay();
  gradeWithHistory(item.key,index+1,{now:new Date(state.revealAt??clicked),clickedAt:new Date(clicked),duration:(clicked-state.shownAt)/1000});
  if(index!==0)state.doneToday++;
  state.lastLang=item.lang;state.cur=null;state.flipped=false;state.undone=null;
  refreshCards();keepUndoVisible('undo-cards')}

function action(kind,data){const item=state.cur;
  if(kind==='known'&&item){const key=item.key;knownWithHistory(key,now());state.lastLang=item.lang;state.cur=null;refreshCards();
    toastAction(t('cards.known_toast'),t('common.undo'),()=>{restoreKnown(key);removeStep('k',key);refreshCards()})}
  if(kind==='skip'&&item){const key=item.key;skipWithHistory(key,now());state.lastLang=item.lang;state.cur=null;refreshCards();
    toastAction(t('cards.skipped_toast'),t('common.undo'),()=>{undoSkip(key,now());removeStep('s',key);refreshCards()})}
  if(kind==='more'){addExtraNew(data.lang,5,now());state.screen='cards';state.cur=null;refreshCards()}
  if(kind==='practice')startPractice(data.lang),renderCards();
  if(kind==='end-practice'){state.screen='cards';state.practice=null;state.cur=null;renderCards()}
  if(kind==='restore'){restoreKnown(data.key);removeStep('k',data.key);refreshCards()}
  if(kind==='undo-skip'){undoSkip(data.key,now());removeStep('s',data.key);refreshCards()}
  if(kind==='back'){state.screen='cards';refreshCards()}}

// ---------- ↶ (Stage 3.1, D55, D59–D62) ----------

// The nav click, the button and ⌘Z / Ctrl+Z all end here. A grade shows its answer side with fresh intervals (D60); Already know
// and Skip show the front. Nothing is played (§4.5). The history is shared by the Cards tab and Learn (D62).
function performUndo(){
  const at=now();stopSpeech();
  const done=undo(at);
  hideToast();
  if(!done){render(true);return false}
  if(done.type==='grade'&&done.step.ff){showLearnUndone(done);return true}
  const k=parseKey(done.key);
  if(k.type==='l'&&(!listeningOn(k.lang)||!pickVoice(k.lang))){toast(t('common.undone'));
    render(true);return true}
  if(state.target!=='both'&&state.target!==k.lang){state.target=state.targetRaw=k.lang;S.set('kb_target',state.target)}
  state.screen='cards';state.practice=null;
  showItem({key:done.key,wordId:k.wordId,lang:k.lang,type:k.type,kind:'undone'},'undo');
  if(k.type==='r'){const arr=cardsOf(k.lang)[`${k.wordId}:r`];if(!arr||arr[3]===0)introduce(k.lang,k.wordId,at)}
  state.undone=done.key;state.played=true;
  if(done.type==='grade'){
    state.flipped=true;state.guess='';state.revealAt=at;state.shownAt=at;state.previews=preview(done.key,new Date(at));
    state.hardNote=getUi().hardNote<5; // shown only while its counter is below 5, and not counted again
    if(done.step.g!==1)state.doneToday=Math.max(0,state.doneToday-1)}
  state.lastLang=k.lang;
  switchView('cards',true);
  topStat();updateCounts();keepUndoVisible('undo-cards');
  return true}

function openLists(){stopSpeech();state.screen='lists';state.flipped=false;state.cur=null;renderCards()}

function initCards(){
const rawCustom=S.get('kb_custom',[]);
state.custom=[...new Set((Array.isArray(rawCustom)?rawCustom:[]).filter(id=>typeof id==='string'&&model.ALL_WORD_IDS.has(id)))];
state.targetRaw=S.get('kb_target','vi');
state.target=TARGETS.includes(state.targetRaw)?state.targetRaw:'vi';
setWordFilter(id=>model.ALL_WORD_IDS.has(id));
configure({order:model.SRS_ORDER,has:hasReading,hasExample:(id,lang)=>{const x=model.EXAMPLES.get(`${id}:${lang}:card`);return!!x&&!x.late},custom:()=>state.custom,hasVoice:lang=>!!pickVoice(lang)});
setDayStart(deckOptions().dayStart);
runMigration(new Date());
onVoicesChange(voicesChanged);
debugLog('render-reset','startup');
state.cur=null;
state.flipped=false;
state.guess='';
state.doneToday=0;
state.screen='cards';
state.practice=null;
state.lastLang=null;
state.day=dayKey(now());
state.undone=null;
const slot=document.createElement('div');slot.innerHTML=undoSlotHtml('undo-cards',false,'cards');$('#cardbox').before(slot.firstElementChild);
$('#undo-cards').onclick=performUndo;
const toolbar=$('#v-cards .toolbar');
const link=document.createElement('button');link.type='button';link.id='srslink';link.style.cssText=ST.link;link.style.display='none';link.onclick=openLists;toolbar.appendChild(link);
const settings=document.createElement('div');settings.id='srssettings';settings.style.cssText=ST.settings;toolbar.appendChild(settings);
const goal=document.createElement('div');goal.id='daysleft';goal.style.cssText=ST.goal;toolbar.appendChild(goal);
// D119: on a phone the settings wait behind one button (app-ui.css), so the card fits the screen.
if(import.meta.env.MODE!=='parity-test'){const more=document.createElement('button');more.type='button';more.id='toolbar-more';more.className='pill';more.textContent=t('cards.settings');
  more.setAttribute('aria-expanded','false');more.setAttribute('aria-controls','srssettings');more.onclick=()=>more.setAttribute('aria-expanded',String($('#v-cards').classList.toggle('more')));$('#target').after(more)}
$$('#target button').forEach(b=>{b.onclick=()=>{debugLog('render-reset','target');state.target=state.targetRaw=b.dataset.t;S.set('kb_target',state.target);state.flipped=false;state.cur=null;if(state.screen==='practice'){state.screen='cards';state.practice=null}refreshCards()}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&state.view==='cards'&&dayKey(now())!==state.day){if(state.cur)refreshSyncedCards();else refreshCards()}});
}

export { diffHtml, performUndo, undoAvailable, DAY, localDay, customWords, deck, topStat, markedTarget, translationMarkup, cardExample, cardExamples, renderCards, ivLabel, intervalLabel, doFlip, rate, initCards, cardsCount, refreshCards, refreshSyncedCards };
