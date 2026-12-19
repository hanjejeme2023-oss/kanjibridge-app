import { localeMeta } from '../i18n/index.js';
import { $, $$ } from './dom.js';
import { state } from './state.js';
import { model } from './data/instance.js';
import { stopSpeech } from './ui/speech.js';
import { cancelChunks, flushChunks } from './ui/chunks.js';
import { cardsCount, topStat, renderCards } from './views/cards.js';
import { renderRules } from './views/rules.js';
import { ffPool, syncFFControls, renderFF } from './views/ff.js';
import { markPassageRead, renderRead } from './views/read.js';
import { filteredGlyphs, renderGlyph } from './views/glyph.js';
import { syncResetLabel } from './footer.js';

function updateCounts(){
  const counts={cards:cardsCount(),
    rules:(model.RULES.find(x=>x.id===state.ruleSel)||{ex:[]}).ex.length,
    ff:state.ffmode==='cards'?ffPool(state.fflang).length:model.FF.filter(f=>state.fff==='all'||f.traps.includes(state.fff)).length,
    read:model.PASSAGES.length,glyph:filteredGlyphs().length};
  Object.entries(counts).forEach(([key,value])=>{const el=$(`#count-${key}`);if(el)el.textContent=value.toLocaleString(localeMeta().numberLocale)});
  keepSelectedTabVisible();
}

// Open note 25 / D45 (docs/STAGE3_SPEC.md §11): keep the selected tab fully visible inside #nav.
// Only #nav.scrollLeft changes (never the window scroll). Changing scrollLeft changes no size, so it cannot loop.
function keepSelectedTabVisible(){const nav=$('#nav'),on=nav&&nav.querySelector('button.on');if(!on)return;
  const n=nav.getBoundingClientRect(),b=on.getBoundingClientRect();
  if(b.right-n.right>0.5)nav.scrollLeft+=Math.ceil(b.right-n.right);
  else if(n.left-b.left>0.5)nav.scrollLeft-=Math.ceil(n.left-b.left)}

function render(preserve=false){cancelChunks();if(state.view!=='cards')state.undone=null;if(state.view!=='ff')state.ffUndone=null;({cards:renderCards,rules:renderRules,ff:renderFF,read:renderRead,glyph:renderGlyph})[state.view](preserve);topStat();updateCounts();keepSelectedTabVisible()}

function rerenderAll(){const x=window.scrollX,y=window.scrollY;syncFFControls(true);syncResetLabel();render(true);flushChunks();window.scrollTo(x,y)}

function switchView(view,preserve=false){if(state.view==='read'&&view!=='read')markPassageRead(state.pid);state.view=view;stopSpeech();$$('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===view));$$('main>section').forEach(s=>s.classList.toggle('hidden',s.id!=='v-'+view));render(preserve)}

function initNav(){
state.view='cards';
$$('#nav button').forEach(b=>b.onclick=()=>{
  if(state.view==='read'&&b.dataset.v!=='read')markPassageRead(state.pid);
  state.view=b.dataset.v;stopSpeech();
  $$('#nav button').forEach(x=>x.classList.toggle('on',x===b));
  $$('main>section').forEach(s=>s.classList.toggle('hidden',s.id!=='v-'+state.view));
  render();
});
if(typeof ResizeObserver!=='undefined'){const nav=$('#nav'),ro=new ResizeObserver(keepSelectedTabVisible);ro.observe(nav);$$('#nav button').forEach(b=>ro.observe(b))}
}

export { keepSelectedTabVisible, updateCounts, render, rerenderAll, switchView, initNav };
