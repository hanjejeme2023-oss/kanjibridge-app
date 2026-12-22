import { state } from './state.js';
import { model } from './data/instance.js';
import { speak, stopSpeech } from './ui/speech.js';
import { doFlip, performUndo, rate, undoAvailable } from './views/cards.js';
import { isApple } from './ui/undoButton.js';
import { renderRules, pickRule } from './views/rules.js';
import { pairsKey } from './views/pairs.js';
import { flipFFCard, rateFFLearn } from './views/ff.js';

// Stage 3.1 §4.7: ⌘Z on Apple devices, Ctrl+Z elsewhere; no Shift or Alt; only on the Cards tab and in Learn. A text field the
// learner has typed in since the card appeared keeps its own text undo; an untouched one does not. The browser's default stays
// when the history is empty. Auto-repeat and IME composition do not undo.
function undoShortcut(e){
  if(typeof e.key!=='string'||e.key.toLowerCase()!=='z'||e.shiftKey||e.altKey)return false;
  if(isApple()?!e.metaKey||e.ctrlKey:!e.ctrlKey||e.metaKey)return false;
  if(!(state.view==='cards'||state.view==='ff'&&state.ffmode==='cards'))return false;
  const el=e.target,tag=el&&el.tagName;
  if(tag==='SELECT'||tag==='TEXTAREA'||el&&el.isContentEditable)return false;
  if(tag==='INPUT'&&el.type!=='checkbox'&&el.dataset.typed==='1')return false;
  if(e.isComposing||!undoAvailable(state.view==='ff'?'ff':'cards'))return false;
  e.preventDefault();
  if(!e.repeat)performUndo();
  return true}

function initKeyboard(){
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.target.closest?.('#sync-controls, #sync-notice'))return;
  if(undoShortcut(e))return;
  if(e.target.tagName==='SELECT')return;
  if(e.target.tagName==='INPUT'&&e.target.type!=='checkbox')return;
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const n=['1','2','3','4'].indexOf(e.key);
  if(state.view==='cards'&&state.flipped&&n>=0){e.preventDefault();rate(n);return}
  if(state.view==='cards'&&state.flipped&&state.cur){const k=e.key.toLowerCase(),w=model.WORD_BY_ID.get(state.cur.wordId);
    if(w&&k==='v'&&state.cur.lang==='vi'){e.preventDefault();stopSpeech();speak(w.v,'vi');return}
    if(w&&k==='c'&&state.cur.lang==='zh'){e.preventDefault();stopSpeech();speak(w.z,'zh');return}}
  if(state.view==='cards'&&!state.flipped&&state.cur&&state.cur.type==='l'&&e.key===' '){e.preventDefault();document.querySelector('#lagain')?.click();return}
  if(state.view==='cards'&&!state.flipped&&state.cur&&(e.key==='Enter'||e.key===' ')){e.preventDefault();doFlip();return}
  if(state.view==='ff'&&state.ffmode==='cards'){
    if(!state.ffflipped&&state.ffcur&&(e.key==='Enter'||e.key===' ')){e.preventDefault();flipFFCard();return}
    if(state.ffflipped&&state.ffcur&&n>=0){e.preventDefault();rateFFLearn(n);return}
  }
  if(state.view==='rules'&&state.pairsMode==='pairs'){pairsKey(e);return}
  if(state.view==='rules'&&state.quiz){
    if(!state.quiz.ans&&n>=0&&n<state.quiz.opts.length){e.preventDefault();pickRule(state.quiz.opts[n]);return}
    if(state.quiz.ans&&(e.key==='Enter'||e.key===' ')){e.preventDefault();state.quiz=null;renderRules();return}
  }
});
}

export { initKeyboard };
