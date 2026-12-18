// The ↶ button of the Cards tab and of False friends Learn (docs/STAGE3_1_SPEC.md §4.6, §4.7, D59).
import { t } from '../../i18n/index.js';
import { $, esc } from '../dom.js';

const undoSvg = (size, style = '') => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${style ? ` style="${style}"` : ''}><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>`;
const UNDO_SVG = undoSvg(18);

// Apple devices (Mac, iPad, iPhone) use ⌘Z, the others Ctrl+Z. Read at the call time.
export const isApple = () => /Mac|iPhone|iPad|iPod/i.test(navigator.platform || '') || /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
export const undoKeys = () => (isApple() ? '⌘Z' : 'Ctrl+Z');

const titleOf = () => t('common.undo_title', { keys: undoKeys() });

// Inline styles, no new CSS rule (parity N6 allows only the original rules). The slot has no height, so the word keeps its place.
const SLOT_STYLE = 'position:relative;height:0';
const buttonStyle = (place, enabled) => `position:absolute;left:0;top:${place === 'ff' ? -9 : -46}px;width:36px;height:36px;padding:0;border-radius:50%;border:1px solid var(--line);background:var(--paper);color:var(--ink);display:inline-flex;align-items:center;justify-content:center;z-index:1;cursor:${enabled ? 'pointer' : 'default'};opacity:${enabled ? 1 : 0.35}`;

export function undoButtonHtml(id, enabled, place) {
  const title = esc(titleOf());
  return `<button type="button" class="undo-btn" id="${id}" data-place="${place}" style="${buttonStyle(place, enabled)}" title="${title}" aria-label="${title}"${enabled ? '' : ' disabled'}>${UNDO_SVG}</button>`;
}

// `place` = 'cards' (between the progress bar and the card) or 'ff' (the left edge of a Learn screen).
export const undoSlotHtml = (id, enabled, place) => `<div class="undo-slot" style="${SLOT_STYLE}">${undoButtonHtml(id, enabled, place)}</div>`;

export function setUndoButton(id, enabled) {
  const button = $(`#${id}`);
  if (!button) return;
  button.disabled = !enabled;
  button.style.cssText = buttonStyle(button.dataset.place, enabled);
  const title = titleOf();
  button.title = title;
  button.setAttribute('aria-label', title);
}

// "↶ Undone": the tag above the word of a card brought back by ↶. The arrow is the button's own icon, scaled to the tag text
// (N1 of the gate: the ↶ character is missing from some fonts). Returns markup; the string is escaped here.
export const undoneTagHtml = () => `${undoSvg(12, 'vertical-align:-2px;margin-right:4px')}${esc(t('common.undone'))}`;

// §4.6 scroll rule: if the button is under the sticky header, scroll up just enough to show it 8 px below the header.
// It never scrolls down.
export function keepUndoVisible(id) {
  const button = $(`#${id}`), header = $('header');
  if (!button || !header) return;
  const limit = header.getBoundingClientRect().bottom + 8, top = button.getBoundingClientRect().top;
  if (top < limit) window.scrollBy(0, top - limit);
}
