// D125: tells the learner when the browser refused to save study records, and lets them try again.
import { $ } from '../dom.js';
import { S } from '../storage.js';
import { t } from '../../i18n/index.js';
import { toast } from './toast.js';

function show() {
  let box = $('#unsaved');
  if (box) return box;
  box = document.createElement('div');
  box.id = 'unsaved';
  const text = document.createElement('p');
  text.setAttribute('role', 'alert');
  const again = document.createElement('button');
  again.type = 'button';
  again.textContent = t('storage.save_again');
  again.onclick = () => { if (!S.saveAgain() && $('#unsaved')) text.textContent = t('storage.still_unsaved'); };
  box.append(text, again);
  $('header').append(box);
  text.textContent = t('storage.unsaved'); // after the box is in the page, so that it is read out
  return box;
}

const askBeforeLeaving = (event) => { event.preventDefault(); };

export function initUnsaved() {
  S.keepUnsaved((count) => {
    if (count) {
      show();
      window.addEventListener('beforeunload', askBeforeLeaving);
    } else if ($('#unsaved')) {
      $('#unsaved').remove();
      window.removeEventListener('beforeunload', askBeforeLeaving);
      toast(t('storage.saved'));
    }
  });
}
