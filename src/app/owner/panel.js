// The owner panel (docs/STAGE3_SPEC.md §10; SRS-6, SRS-23): /app/#owner. English only, not part of the learner UI,
// not in the i18n catalog. Nothing here is linked from the app. Everything it changes is local to this browser.
import { esc } from '../dom.js';
import { S } from '../storage.js';
import { model } from '../data/instance.js';
import { pickVoice } from '../ui/speech.js';
import { buildQueue } from '../srs/queue.js';
import { ESTIMATE } from '../srs/estimate.js';
import { listeningOn, deck } from '../srs/config.js';
import { memory, isMastered } from '../srs/scheduler.js';
import { inspectV2, migrationError } from '../srs/migrate.js';
import { cardsOf, GUARD_LIMIT, getUi, KEYS, kbSize, lastStudied, logMonths, readChunk, readLog, revkeyList, skippedRecords } from '../srs/store.js';
import { getDay, knownList } from '../srs/today.js';

const LANGS = ['zh', 'vi'];
const STATES = ['New', 'Learning', 'Review', 'Relearning'];
const now = () => Date.now();
const iso = (ms) => (ms && Math.abs(ms) <= 8.64e15 ? new Date(ms).toISOString().replace('T', ' ').slice(0, 16) + ' UTC' : '—');
const row = (label, value) => `<tr><th style="text-align:left;font-weight:500;padding:3px 14px 3px 0;vertical-align:top">${esc(label)}</th><td style="padding:3px 0">${value}</td></tr>`;
const table = (rows) => `<table style="border-collapse:collapse;font-size:13px">${rows.join('')}</table>`;
const box = (title, body) => `<section style="margin:0 0 18px"><h3 style="font-size:14px;margin:0 0 6px">${esc(title)}</h3>${body}</section>`;

function modelSection() {
  return box('Anki v3 / SM-2', '<code style="overflow-wrap:anywhere">'+esc(JSON.stringify(deck()))+'</code>');
}

function languageSection(lang) {
  const t = now();
  const cards = cardsOf(lang), counts = [0, 0, 0, 0];
  let mastered = 0, born = 0;
  for (const [id, arr] of Object.entries(cards)) {
    counts[arr[3]]++;
    if (id.endsWith(':r') && isMastered(arr)) mastered++;
    if (id.endsWith(':l')) born++;
  }
  const q = buildQueue(lang, { now: t });
  const day = getDay(t)[lang];
  const voice = !!pickVoice(lang);
  return box(`${lang === 'zh' ? 'Chinese' : 'Vietnamese'}`, table([
    row('Cards by state', STATES.map((name, i) => `${name} ${counts[i]}`).join(' · ')),
    row(`Mastered (reading, interval ≥ 21 d)`, String(mastered)),
    row('Due today (queue)', String(q.items.length)),
    row('Held by the review cap / by a sibling', `${q.overCap} / ${q.heldBySibling}`),
    row('Known / skipped today', `${knownList(lang).length} / ${day.skipped.length}`),
    row('Listening setting (read-only; change it in the Cards toolbar)', listeningOn(lang) ? 'On' : 'Off'),
    row('Listening cards: born / hidden (setting Off) / hidden (no voice)', `${born} / ${q.hidden.listeningOff} / ${q.hidden.noVoice}${voice ? '' : ' (no voice in this browser)'}`),
  ]));
}

function lookupSection() {
  return box('Card lookup', `<div style="font-size:13px"><input id="owner-word" placeholder="word (kanji)" style="width:140px"> <select id="owner-lang"><option value="zh">zh</option><option value="vi">vi</option></select> <button type="button" id="owner-find">Find</button></div><div id="owner-card" style="font-size:13px;margin-top:6px"></div>`);
}

function estimateSection() {
  return box('Minutes estimate constants', `<code style="font-size:12px">${esc(JSON.stringify(ESTIMATE))}</code>`);
}

// "Skipped" = stored records that could not be read (wrong type or box); the other records are used (§3.8, §8).
function migrationText() {
  const meta = S.get(KEYS.meta, null), v2 = inspectV2(S.get('kb_srs', null));
  const at = meta && typeof meta.at === 'number' ? iso(meta.at * 1000) : null;
  return `${at ? `done ${at}` : 'not needed or not done'}; kb_srs has ${v2.total} records, ${v2.skipped} skipped${migrationError ? `; error: ${migrationError}` : ''}`;
}

function storageSection() {
  const last = lastStudied();
  return box('Storage and log', table([
    row('Characters used by kb_ keys', `${kbSize().toLocaleString('en-US')} of ${GUARD_LIMIT.toLocaleString('en-US')} (guard)`),
    row('Log months', esc(logMonths().join(', ') || '—')),
    row('logDropped', String(getUi().logDropped)),
    row('Migration from app v2', esc(migrationText())),
    row('Skipped unreadable card records (zh / vi)', LANGS.map(skippedRecords).join(' / ')),
    row('Last studied', esc(iso(last))),
  ]) + `<p style="margin:8px 0 0"><button type="button" id="owner-export">Export the review log (JSON)</button></p>`);
}

function lookupCard(word, lang) {
  const w = model.WORDS.find((x) => x.j === word || x.h === word || x.z === word) || model.FF.find((x) => x.w === word)?.word;
  if (!w) return 'No such word.';
  const out = [];
  for (const type of ['r', 'l', 'f']) {
    const key = `${w.id}:${lang}:${type}`;
    if (!cardsOf(lang)[`${w.id}:${type}`]) continue;
    const m = memory(key, now());
    out.push(`<div style="margin:6px 0"><b>${esc(key)}</b> ${table([
      row('Interval / ease', `${m.ivl} d / ${m.ease/10}%`),
      row('State', esc(STATES[m.state] ?? String(m.state))),
      row('Due / last review', `${esc(iso(m.due))} / ${esc(iso(m.lastReview))}`),
      row('Reps / lapses', `${m.reps} / ${m.lapses}`),
    ])}${logOf(key)}</div>`);
  }
  return out.join('') || 'No cards for this word and language yet.';
}

function logOf(key) {
  const index = revkeyList().indexOf(key);
  if (index < 0) return '';
  const lines = [];
  for (const month of logMonths()) {
    const base = Date.parse(`${month}-01T00:00:00Z`);
    for (const [offset, i, grade, duration] of readChunk(month)) {
      if (i === index) lines.push(`${iso(offset)} grade ${grade}${duration ? `, ${duration}ms` : ''}`);
    }
  }
  return lines.length ? `<div style="font-size:12px;color:#666">${lines.map(esc).join('<br>')}</div>` : '';
}

function exportLog() {
  const data = JSON.stringify(readLog());
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'kb-review-log.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function build() {
  const el = document.createElement('section');
  el.id = 'owner-panel';
  el.setAttribute('style', 'border:1px dashed #999;border-radius:12px;padding:14px 16px;margin:0 0 20px;background:#fafafa');
  el.innerHTML = `<h2 style="font-size:16px;margin:0 0 10px">Owner panel (this browser only)</h2>${modelSection()}${LANGS.map(languageSection).join('')}${lookupSection()}${estimateSection()}${storageSection()}`;
  el.querySelector('#owner-find').onclick = () => { el.querySelector('#owner-card').innerHTML = lookupCard(el.querySelector('#owner-word').value.trim(), el.querySelector('#owner-lang').value); };
  el.querySelector('#owner-export').onclick = exportLog;
  return el;
}

function sync() {
  const open = location.hash === '#owner';
  const old = document.getElementById('owner-panel');
  if (old) old.remove();
  if (!open) return;
  const main = document.querySelector('main');
  if (main) main.prepend(build());
}

export function initOwner() {
  sync();
  window.addEventListener('hashchange', sync);
}

