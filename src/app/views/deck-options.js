import { t } from '../../i18n/index.js';
import { esc } from '../dom.js';
import { cardsOf, LANGS } from '../srs/store.js';
import { deck, defaults, newPerDay, NEW_PER_DAY_DEFAULT, saveDeck } from '../srs/config.js';
import { setDayStart } from '../srs/day.js';

const percentages = new Set(['startingEase','easyBonus','intervalModifier','hardInterval',
  'EASE_AGAIN','EASE_HARD','EASE_EASY','MIN_EASE']);
const fields = ['reviewLimit','learningSteps','graduatingInterval','easyInterval','relearningSteps',
  'minimumInterval','newInterval','startingEase','easyBonus','intervalModifier','hardInterval',
  'maximumInterval','EASE_AGAIN','EASE_HARD','EASE_EASY','MIN_EASE','leechThreshold','dayStart'];

const labels = {
  reviewLimit: () => t('deck.review_limit'),
  learningSteps: () => t('deck.learning_steps'),
  graduatingInterval: () => t('deck.graduating_interval'),
  easyInterval: () => t('deck.easy_interval'),
  relearningSteps: () => t('deck.relearning_steps'),
  minimumInterval: () => t('deck.minimum_interval'),
  newInterval: () => t('deck.new_interval'),
  startingEase: () => t('deck.starting_ease'),
  easyBonus: () => t('deck.easy_bonus'),
  intervalModifier: () => t('deck.interval_modifier'),
  hardInterval: () => t('deck.hard_interval'),
  maximumInterval: () => t('deck.maximum_interval'),
  EASE_AGAIN: () => t('deck.ease_again'),
  EASE_HARD: () => t('deck.ease_hard'),
  EASE_EASY: () => t('deck.ease_easy'),
  MIN_EASE: () => t('deck.min_ease'),
  leechThreshold: () => t('deck.leech_threshold'),
  dayStart: () => t('deck.day_start'),
};

function field(key, label, value) {
  const steps = Array.isArray(value);
  const display = steps ? value.map(m=>m+'m').join(' ') :
    percentages.has(key) ? Number((value*100).toFixed(6)) : value;
  return `<label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 0;font-size:14px">
    ${esc(label)}<input required style="width:30%;min-width:75px;padding:6px;font:inherit" name="${key}"
    ${steps ? 'type="text"' : 'type="number" step="any"'} value="${esc(String(display))}"></label>`;
}

export function openDeckOptions(onSave) {
  const dialog = document.createElement('dialog');
  dialog.id = 'deck-options';
  dialog.setAttribute('aria-labelledby','deck-heading');
  dialog.style.cssText = 'max-width:min(460px,92vw);width:100%;box-sizing:border-box;max-height:88vh;border:1px solid var(--line);border-radius:16px;background:var(--paper);color:var(--ink);padding:18px';
  const options = deck();
  const count = LANGS.reduce((n,lang)=>n+Object.values(cardsOf(lang)).filter(a=>a[9]===1).length,0);
  dialog.innerHTML = `<form>
    <h2 id="deck-heading" style="font-size:17px;margin:0">${esc(t('deck.title'))}</h2>
    <p class="small sub">${esc(t('deck.help'))}</p>
    ${LANGS.map(lang=>field(lang,t('deck.new',{lang:lang==='zh'?t('lang.zh'):t('lang.vi')}),newPerDay('main',lang))).join('')}
    ${fields.map(key=>field(key,labels[key](),options[key])).join('')}
    <p class="small sub">${esc(t('deck.action',{n:count}))}</p>
    <button class="pill" type="button" data-reset>${esc(t('deck.reset'))}</button>
    <div style="position:sticky;bottom:0;background:var(--paper);padding:8px 0;text-align:right">
      <div role="alert" style="font-size:13px;color:var(--wrong)"></div>
      <button class="pill" type="button" data-close>${esc(t('deck.close'))}</button>
      <button class="pill" type="submit">${esc(t('deck.save'))}</button>
    </div></form>`;
  const form = dialog.querySelector('form');
  function apply(o,limits) {
    if (!Object.values(limits).every(n=>Number.isSafeInteger(n)&&n>=0) || !saveDeck(o,limits)) {
      dialog.querySelector('[role=alert]').textContent=t('deck.invalid');
      return;
    }
    setDayStart(o.dayStart);
    dialog.close();
    onSave();
  }
  form.onsubmit = event => {
    event.preventDefault();
    const data = new FormData(form);
    const o = { ...defaults };
    for (const key of fields) {
      const value = data.get(key).trim();
      if (Array.isArray(defaults[key])) {
        o[key] = value.split(/\s+/).map(step=>{
          const match = /^(\d+(?:\.\d+)?)([mhd])$/.exec(step);
          return match ? Number(match[1])*({m:1,h:60,d:1440})[match[2]] : NaN;
        });
      } else o[key] = Number(value)/(percentages.has(key) ? 100 : 1);
    }
    apply(o,{zh:Number(data.get('zh')),vi:Number(data.get('vi'))});
  };
  dialog.querySelector('[data-reset]').onclick = ()=>apply(defaults,{zh:NEW_PER_DAY_DEFAULT,vi:NEW_PER_DAY_DEFAULT});
  dialog.querySelector('[data-close]').onclick = ()=>dialog.close();
  dialog.onkeydown = e=>e.stopPropagation();
  dialog.onclose = ()=>dialog.remove();
  document.body.appendChild(dialog);
  dialog.showModal();
}
