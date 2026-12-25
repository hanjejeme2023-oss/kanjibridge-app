// D119: the top of the account panel. Who is signed in, and how the study is going.
import { localeMeta, t } from '../../i18n/index.js';
import { esc } from '../dom.js';
import { studyStats, wordStats } from '../srs/stats.js';
import { todayQueue } from '../srs/index.js';
import { YOUNG_DAYS } from '../../srs/sm2.js';

const num = n => Number(n).toLocaleString(localeMeta().numberLocale);
const weekday = at => new Intl.DateTimeFormat(localeMeta().htmlLang, { weekday: 'short' }).format(new Date(at));

export const displayName = user => {
  const meta = user?.user_metadata ?? {};
  const name = [meta.full_name, meta.name].find(value => typeof value === 'string' && value.trim());
  return name?.trim() || String(user?.email ?? '').split('@')[0];
};
export const initial = user => ([...displayName(user)][0] ?? '').toUpperCase();

function tile(value, label) {
  return `<div class="pf-tile"><b>${esc(value)}</b><span>${esc(label)}</span></div>`;
}

function languageRow(lang) {
  const { mastered, started, total } = wordStats(lang), part = n => (total ? n / total * 100 : 0);
  const text = t('profile.words', { learned: num(mastered), started: num(started), total: num(total) });
  return `<div class="pf-lang"><div class="pf-row"><b>${esc(t(lang === 'zh' ? 'lang.zh' : 'lang.vi'))}</b><span>${esc(text)}</span></div>
    <div class="pf-bar" aria-hidden="true"><i style="width:${part(mastered)}%"></i><i class="soft" style="width:${part(started)}%"></i></div></div>`;
}

function weekChart(recent) {
  const top = Math.max(1, ...recent.map(day => day.n));
  return `<div class="pf-week" role="img" aria-label="${esc(t('profile.week_label', { list: recent.map(day => `${weekday(day.at)} ${num(day.n)}`).join(t('cards.play_sep')) }))}">${recent.map((day, i) =>
    `<div class="pf-day${i === recent.length - 1 ? ' now' : ''}"><small>${day.n ? esc(num(day.n)) : ''}</small><i style="height:${day.n ? Math.max(4, Math.round(day.n / top * 40)) : 2}px"${day.n ? '' : ' class="none"'}></i><span>${esc(weekday(day.at))}</span></div>`).join('')}</div>`;
}

// What to study next: the chosen language first, then the other one if the learner has started it.
function nextStep(target, left) {
  const here = target === 'both' ? ['vi', 'zh'] : [target], open = here.find(lang => left[lang] > 0);
  if (open) return target === 'both' ? { target, n: left.vi + left.zh } : { target, n: left[target] };
  const other = ['vi', 'zh'].find(lang => !here.includes(lang) && left[lang] > 0 && (stats => stats.mastered + stats.started > 0)(wordStats(lang)));
  return other ? { target: other, n: left[other] } : null;
}
function nextHtml(step) {
  if (!step) return `<p class="pf-done">${esc(t('profile.all_done'))}</p>`;
  const lang = t(step.target === 'both' ? 'lang.both' : step.target === 'zh' ? 'lang.zh' : 'lang.vi');
  return `<button type="button" class="pill dark" id="profile-next" data-target="${step.target}">${esc(t('profile.next', { lang, n: num(step.n) }))}</button>`;
}

// `target` is the language chosen on the Cards tab ('vi', 'zh' or 'both'): "left today" counts the same cards as the header.
export function dashboardHtml(target, now = Date.now()) {
  const { today, streak, recent } = studyStats(now);
  const left = { vi: todayQueue('vi', { now }).length, zh: todayQueue('zh', { now }).length };
  return `<div class="pf-tiles">${tile(t('profile.days', { n: num(streak) }), t('profile.streak'))}${tile(t('profile.answers', { n: num(today) }), t('profile.today'))}${tile(t('profile.cards', { n: num(target === 'both' ? left.vi + left.zh : left[target]) }), t('profile.left'))}</div>${nextHtml(nextStep(target, left))}
    <div class="pf-head">${esc(t('profile.week'))}</div>${weekChart(recent)}
    <div class="pf-head">${esc(t('profile.progress'))}</div>${languageRow('vi')}${languageRow('zh')}<p class="pf-note">${esc(t('profile.learned_note', { n: num(YOUNG_DAYS) }))}</p>`;
}
