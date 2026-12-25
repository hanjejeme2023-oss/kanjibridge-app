// Sound pairs (docs/STAGE3_1_SPEC.md §5, D56, D63–D66): a mode inside the Sound rules tab. See one reading of a word, recall the
// other. Nothing is recorded: the only write is kb_pairs_dir when the direction changes (§5.6). The round and its words are
// pure (../lib/pairs.js); this file is the screen.
import { localeMeta, t, tHtml } from '../../i18n/index.js';
import { $, $$, esc } from '../dom.js';
import { judge } from '../lib/judge.js';
import {
  COLOURS, DIRS, ROUND_SIZE, again, createRound, currentId, directionOf, fraction, good, isDone, normaliseDir, pairWords, pickRound, position, splitWord, studiedIds,
} from '../lib/pairs.js';
import { S } from '../storage.js';
import { state } from '../state.js';
import { model } from '../data/instance.js';
import { ruleTags } from '../ui/ruleTags.js';
import { langName, speak, stopSpeech, spk } from '../ui/speech.js';
import { fullOrder } from '../srs/context.js';
import { cardsOf } from '../srs/store.js';
import { knownList } from '../srs/index.js';
import { diffHtml } from './cards.js';

const DIR_KEY = 'kb_pairs_dir';
const num = (n) => Number(n).toLocaleString(localeMeta().numberLocale);
const other = (lang) => (lang === 'vi' ? 'zh' : 'vi');
const sayOf = (word, lang) => (lang === 'vi' ? word.v : word.z);

// Kept in memory only (§5.3): the round survives a tab or language switch and is lost on reload.
const memory = { round: null, seen: new Set(), phase: 'front', guess: '' };

const wordOf = (id) => model.WORD_BY_ID.get(id);
const allIds = () => pairWords(fullOrder('vi'), wordOf);
const direction = () => normaliseDir(S.get(DIR_KEY, 'mix'));

function newRound() {
  const ids = allIds();
  const studied = studiedIds({ cards: { zh: cardsOf('zh'), vi: cardsOf('vi') }, known: [...knownList('zh'), ...knownList('vi')] });
  memory.round = createRound(pickRound({ ids, studied, seen: memory.seen }));
  memory.phase = 'front';
  memory.guess = '';
}

// Drops the round in memory (Reset, §7).
export function dropPairsRound() { memory.round = null; memory.seen = new Set(); memory.phase = 'front'; memory.guess = ''; }

// ---------- the markup ----------

const colour = (i) => COLOURS[i % COLOURS.length];
const mark = (i, text, pad = 4) => `<span style="background:${colour(i)};border-radius:6px;padding:0 ${pad}px">${text}</span>`;

// A reading with its separators; each syllable gets the colour of its character (aligned words only).
function readingHtml(text, parts, aligned) {
  if (!aligned) return esc(text);
  let out = '', at = 0;
  parts.forEach((part, i) => { out += esc(text.slice(at, part.at)) + mark(i, esc(part.text)); at = part.at + part.text.length; });
  return out + esc(text.slice(at));
}

function directionHtml() {
  const setting = direction();
  const label = (from, to) => t('pairs.direction', { from: t(`lang.short_${from}`), to: t(`lang.short_${to}`) });
  const buttons = [['vi-zh', label('vi', 'zh')], ['zh-vi', label('zh', 'vi')], ['mix', t('pairs.dir_mixed')]];
  return `<div style="margin-bottom:22px"><div class="seg" id="pairsdir" role="group" aria-label="${esc(t('pairs.direction_label'))}">${buttons.map(([value, text]) => `<button type="button" data-d="${value}" class="${value === setting ? 'on' : ''}" aria-pressed="${value === setting}">${esc(text)}</button>`).join('')}</div></div>`;
}

function progressHtml(round) {
  return `<div class="sub small" style="text-align:center;margin-bottom:8px">${esc(num(position(round)))} / ${esc(num(round.total))}</div>
    <div class="progress" style="margin-bottom:40px"><i style="width:${fraction(round) * 100}%"></i></div>`;
}

function frontHtml(round, id) {
  const word = wordOf(id), dir = directionOf(round, id, direction());
  const given = dir === 'vi-zh' ? 'vi' : 'zh', recall = other(given);
  const givenText = given === 'vi' ? word.v : word.p;
  const field = recall === 'vi' ? t('lang.vi') : t('lang.zh_pinyin');
  return `<div class="stage" data-pair="${esc(id)}" data-dir="${dir}">${progressHtml(round)}
    <div class="giant han">${esc(word.j)}</div>
    <div style="margin-top:22px"><div class="sub small">${esc(langName(given))}</div>
      <div style="font-size:22px">${esc(givenText)}${spk(sayOf(word, given), given)}</div></div>
    <div class="answer-in">
      <label class="field"><span>${esc(field)}</span><input id="pguess" autocomplete="off" spellcheck="false" placeholder="${esc(t('cards.guess_placeholder'))}"></label>
      <div><button class="pill dark" id="pflip" type="button">${esc(t('cards.show_answer'))}<span class="key">Enter</span></button></div>
      <div class="sub small">${esc(t('cards.no_tone_ok'))}</div>
    </div></div>`;
}

function backHtml(round, id) {
  const word = wordOf(id), dir = directionOf(round, id, direction());
  const given = dir === 'vi-zh' ? 'vi' : 'zh', recall = other(given);
  const split = splitWord(word), guess = memory.guess;
  const chars = split.aligned ? split.chars.map((c, i) => mark(i, esc(c), 2)).join('') : esc(word.j);
  const block = (lang) => {
    const zh = lang === 'zh';
    const text = zh ? word.p.normalize('NFC') : word.v;
    const label = zh && word.z !== word.j ? `${esc(langName('zh'))} <span class="zh">${esc(word.z)}</span>` : esc(langName(lang));
    let extra = '';
    if (lang === recall && guess) {
      const result = zh ? judge(guess, 'zh', [word.p]) : judge(guess, 'vi', [word.v], word.va || []);
      extra = `<div class="you sub">${tHtml('cards.yours', { s: diffHtml(guess, word, lang) })}</div>${result === 'ok' ? `<div class="you ok">${esc(t('common.correct'))}</div>` : `<div class="you ng">${esc(text)}</div>`}`;
    }
    return `<div><div class="lang">${label}</div><div class="val">${readingHtml(text, zh ? split.zh : split.vi, split.aligned)}${spk(sayOf(word, lang), lang)}</div>${extra}</div>`;
  };
  const tags = split.aligned ? ruleTags(word) : '';
  return `<div class="stage" data-pair="${esc(id)}" data-dir="${dir}">${progressHtml(round)}
    <div class="giant han">${chars}</div>
    <div class="reveal">
      <div class="ans">${block(given)}${block(recall)}</div>
      ${tags ? `<div class="meta">${tags}</div>` : ''}
      <div class="rate"><button class="pill" type="button" data-pr="again"><span class="key">1</span>${esc(t('cards.rate_again'))}</button><button class="pill" type="button" data-pr="good"><span class="key">3</span>${esc(t('cards.rate_ok'))}</button></div>
      <div class="sub small" style="margin-top:14px">${esc(t('cards.practice_note'))}</div>
      <div class="sub small" style="margin-top:8px"><span class="key">V</span>${esc(t('cards.play_vi'))}${esc(t('cards.play_sep'))}<span class="key">C</span>${esc(t('cards.play_zh'))}</div>
    </div></div>`;
}

function doneHtml() {
  const next = Math.min(ROUND_SIZE, allIds().length);
  return `<div class="done" data-pairs-done><h2>${esc(t('pairs.round_done'))}</h2><p class="sub small">${esc(t('cards.practice_note'))}</p>
    <div style="margin-top:22px"><button class="pill dark" id="pnext" type="button">${esc(t('pairs.next_round', { n: num(next) }))}</button></div></div>`;
}

// ---------- the screen ----------

export function renderPairs() {
  const box = $('#pairsbox');
  if (!box) return;
  if (memory.phase === 'front' && $('#pguess')) memory.guess = $('#pguess').value; // a language switch keeps what was typed
  if (!memory.round) newRound();
  const round = memory.round;
  const body = !round.total || isDone(round) ? doneHtml() : memory.phase === 'back' ? backHtml(round, currentId(round)) : frontHtml(round, currentId(round));
  box.innerHTML = directionHtml() + body;
  $$('#pairsdir button').forEach((b) => { b.onclick = () => setDirection(b.dataset.d); });
  const flip = $('#pflip'), input = $('#pguess');
  if (flip) flip.onclick = showBack;
  if (input) { input.value = memory.guess; input.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); showBack(); } }; if (state.view === 'rules') input.focus({ preventScroll: true }); }
  $$('#pairsbox [data-pr]').forEach((b) => { b.onclick = () => (b.dataset.pr === 'again' ? rate(false) : rate(true)); });
  const next = $('#pnext');
  if (next) next.onclick = () => { newRound(); showFront(); };
}

// What is spoken when a side appears (§5.5): the given reading on the front, the recalled one on the back. Mute applies.
function playSide(side) {
  const round = memory.round;
  if (!state.autoplay || !round || isDone(round)) return;
  const id = currentId(round), word = wordOf(id), dir = directionOf(round, id, direction());
  const given = dir === 'vi-zh' ? 'vi' : 'zh';
  stopSpeech();
  speak(sayOf(word, side === 'front' ? given : other(given)), side === 'front' ? given : other(given), null, true);
}

function showFront() { memory.phase = 'front'; memory.guess = ''; if ($('#pguess')) $('#pguess').value = ''; renderPairs(); playSide('front'); }

function showBack() {
  if (!memory.round || isDone(memory.round) || memory.phase !== 'front') return;
  memory.guess = ($('#pguess') || {}).value || '';
  memory.phase = 'back';
  renderPairs();
  playSide('back');
}

function rate(isGood) {
  if (!memory.round || memory.phase !== 'back') return;
  stopSpeech();
  (isGood ? good : again)(memory.round);
  memory.guess = '';
  if (isDone(memory.round)) { memory.phase = 'front'; renderPairs(); return; }
  showFront();
}

function setDirection(value) {
  if (!DIRS.includes(value) || value === direction()) return;
  S.set(DIR_KEY, value); // the only write of Sound pairs
  if (memory.round && !isDone(memory.round)) showFront(); else renderPairs();
}

// ---------- keys (§5.5) ----------

// Returns true when the key was used. `e.target` is not an input here (keyboard.js returns for inputs first).
export function pairsKey(e) {
  const round = memory.round;
  if (!round || isDone(round)) return false;
  const id = currentId(round), word = wordOf(id), dir = directionOf(round, id, direction());
  const given = dir === 'vi-zh' ? 'vi' : 'zh', key = e.key.toLowerCase();
  if (memory.phase === 'front') {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showBack(); return true; }
    if ((key === 'v' && given === 'vi') || (key === 'c' && given === 'zh')) { e.preventDefault(); stopSpeech(); speak(sayOf(word, given), given); return true; }
    return false;
  }
  if (e.key === '1') { e.preventDefault(); rate(false); return true; }
  if (e.key === '3') { e.preventDefault(); rate(true); return true; }
  if (key === 'v' || key === 'c') { e.preventDefault(); const lang = key === 'v' ? 'vi' : 'zh'; stopSpeech(); speak(sayOf(word, lang), lang); return true; }
  return false;
}

// ---------- the switch "Rules | Sound pairs" (D63) ----------

// Makes the switch and the pairs box when missing, then shows the mode that is selected. Called by renderRules() at each render.
// In Rules mode everything below the switch is as before.
export function syncPairsMode(rerender) {
  const section = $('#v-rules');
  let bar = $('#pairsmode');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'pairsmode';
    bar.style.cssText = 'margin:0 0 24px';
    const box = document.createElement('div');
    box.id = 'pairsbox';
    box.className = 'hidden';
    const anchor = $('#rulebar');
    section.insertBefore(bar, anchor);
    section.appendChild(box);
  }
  const mode = state.pairsMode === 'pairs' ? 'pairs' : 'rules';
  bar.innerHTML = `<div class="seg" role="group" aria-label="${esc(t('pairs.mode_label'))}">${[['rules', t('pairs.rules_tab')], ['pairs', t('pairs.title')]].map(([value, text]) => `<button type="button" data-p="${value}" class="${value === mode ? 'on' : ''}" aria-pressed="${value === mode}">${esc(text)}</button>`).join('')}</div>`;
  $$('#pairsmode button').forEach((b) => { b.onclick = () => { if (state.pairsMode === b.dataset.p) return; stopSpeech(); state.pairsMode = b.dataset.p; rerender(); if (b.dataset.p === 'pairs') playSide(memory.phase); }; });
  const explain = section.querySelector('.tab-explain');
  // The marker follows the mode, so that a language switch fills the right line.
  explain.dataset.i18n = mode === 'pairs' ? 'pairs.explain' : 'rules.explain';
  explain.textContent = mode === 'pairs' ? t('pairs.explain') : t('rules.explain');
  $('#rulebar').classList.toggle('hidden', mode === 'pairs');
  $('#ruledetail').classList.toggle('hidden', mode === 'pairs');
  $('#pairsbox').classList.toggle('hidden', mode !== 'pairs');
  return mode;
}
