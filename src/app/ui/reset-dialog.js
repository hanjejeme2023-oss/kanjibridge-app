// D104/D105: the footer Reset asks once more, says that a copy is kept, and starts on Cancel.
import { BackupError } from '../../backup/records.js';
import { t } from '../../i18n/index.js';
import { dialog, button, element } from './sync.js';

const failures = { safety:()=>t('reset.failed_safety'), online:()=>t('reset.failed_online'),
  unsynced:()=>t('reset.failed_unsynced'), choice:()=>t('reset.failed_choice') };

export function openResetDialog(reset) {
  if (document.querySelector('#reset-dialog')) return;
  const box=dialog('reset-dialog',t('footer.reset'));
  const message=element('p',{text:t('reset.body'),'aria-live':'polite'});
  const actions=element('div',{style:'display:flex;flex-wrap:wrap;gap:10px;'});
  let busy=false;
  // Removed when closed, so the page is left as it was.
  const close=()=>{box.close();box.remove();};
  const cancel=button(t('sync.cancel'),'reset-cancel',close);
  const confirm=button(t('reset.confirm'),'reset-confirm',async()=>{
    busy=true;confirm.disabled=true;cancel.disabled=true;message.textContent=t('reset.working');
    // Closed just before the records go: focus returns to the Reset button while the page is redrawn.
    try { await reset(close); }
    catch(error) {
      message.textContent=(failures[error instanceof BackupError?error.code:'']??(()=>t('reset.failed')))();
      confirm.hidden=true;cancel.disabled=false;cancel.textContent=t('backup.close');
      if(!box.open)box.showModal();
      cancel.focus();
    } finally { busy=false; }
  });
  box.addEventListener('cancel',event=>{event.preventDefault();if(!busy)close();});
  actions.append(confirm,cancel);box.append(message,actions);
  box.showModal();cancel.focus();
}
