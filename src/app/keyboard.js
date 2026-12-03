import { state } from './state.js';
import { model } from './data/instance.js';
import { speak, stopSpeech } from './ui/speech.js';
import { doFlip, rate } from './views/cards.js';
import { renderRules, pickRule } from './views/rules.js';
import { flipFFCard, rateFFLearn } from './views/ff.js';

function initKeyboard(){
document.addEventListener('keydown',e=>{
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
  if(state.view==='rules'&&state.quiz){
    if(!state.quiz.ans&&n>=0&&n<state.quiz.opts.length){e.preventDefault();pickRule(state.quiz.opts[n]);return}
    if(state.quiz.ans&&(e.key==='Enter'||e.key===' ')){e.preventDefault();state.quiz=null;renderRules();return}
  }
});
}

export { initKeyboard };
