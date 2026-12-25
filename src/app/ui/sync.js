// D74–D76 / Stage 4 §6. All visible strings come from the Japanese catalog.
import { readBackup, summarize, BackupError } from '../../backup/records.js';
import { downloadBackup } from '../../backup/download.js';
import { t } from '../../i18n/index.js';
import { keepSelectedTabVisible, switchView } from '../nav.js';
import { dashboardHtml, displayName, initial } from './profile.js';
import { toast } from './toast.js';
import { state } from '../state.js';

const panelStyle = 'border:1px solid var(--line);border-radius:14px;background:var(--paper);color:var(--ink);padding:20px;box-shadow:0 10px 35px #0002;';
const time = value => typeof value === 'string' && Number.isFinite(Date.parse(value))
  ? new Intl.DateTimeFormat('ja-JP',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value)) : t('sync.never');
export function element(tag, { id, text, style, ...attrs } = {}) {
  const el = document.createElement(tag);
  if(id) el.id=id; if(text!==undefined) el.textContent=text; if(style) el.style.cssText=style;
  for(const [name,value] of Object.entries(attrs)) el.setAttribute(name,value);
  return el;
}
export function button(text, id, action) {
  const b = element('button',{id,text,type:'button',class:'pill',style:'padding:6px 12px;white-space:normal;'});
  b.onclick=action; return b;
}
export function dialog(id, title) {
  const d=element('dialog',{id,'aria-labelledby':`${id}-title`,style:panelStyle+'width:min(480px,calc(100vw - 28px));max-height:calc(100dvh - 32px);overflow:auto;'});
  const heading=element('h2',{id:`${id}-title`,text:title,style:'font-size:18px;margin:0 0 12px;'});
  d.append(heading); document.body.append(d); return d;
}

const PERSON='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 22v-2a8 8 0 0 1 16 0v2"/></svg>';
// Set by the login button: the page reloads after Google, and only then a message may say that it worked.
const LOGIN_MARK='login_started', LOGIN_TIME=600000;
const mark={set(){try{sessionStorage.setItem(LOGIN_MARK,String(Date.now()));}catch{/* optional */}},
  take(){try{const at=Number(sessionStorage.getItem(LOGIN_MARK));sessionStorage.removeItem(LOGIN_MARK);return at>0&&Math.abs(Date.now()-at)<LOGIN_TIME;}catch{return false;}}};

export function initSyncUI(sync, { onReset } = {}) {
  const bar=document.querySelector('header .bar');
  const controls=element('div',{id:'sync-controls'});
  const statusButton=element('button',{id:'sync-status',type:'button'});
  statusButton.setAttribute('aria-live','polite');
  const login=button(t('sync.login'),'sync-login',()=>signIn());
  const account=button(t('sync.account'),'sync-account',()=>{});
  account.setAttribute('aria-label',t('sync.account'));
  account.style.cssText='';
  account.setAttribute('aria-expanded','false'); account.setAttribute('aria-controls','sync-menu');
  const menu=element('section',{id:'sync-menu','aria-label':t('profile.title')});
  const signIn=async()=>{
    mark.set();await sync.signIn();
    const st=sync.status();if(!st.user&&st.state==='error'){mark.take();toast(t('profile.login_failed'));}
  };
  // The hidden attribute needs an inline override because the panel uses display:flex.
  const hideMenu=()=>{menu.hidden=true;menu.style.display='none';account.setAttribute('aria-expanded','false');};
  const showMenu=()=>{drawStats();menu.hidden=false;menu.style.display='flex';account.setAttribute('aria-expanded','true');closeMenu.focus({preventScroll:true});menu.scrollTop=0;};
  account.onclick=()=>{if(menu.hidden){showMenu();void refreshNote();}else hideMenu();};
  const closeMenu=element('button',{id:'profile-close',type:'button',class:'pf-close',text:'×','aria-label':t('backup.close')});
  closeMenu.onclick=()=>{hideMenu();account.focus();};
  const avatar=element('div',{class:'pf-avatar','aria-hidden':'true'}), name=element('div',{class:'pf-name'});
  const email=element('div',{class:'sub small'}), last=element('div',{class:'sub small'});
  const who=element('div',{class:'pf-who'}), whoText=element('div');
  const syncState=element('div',{id:'profile-sync',class:'small'});
  const syncLine=element('div',{class:'pf-sync'});
  syncLine.append(syncState,last);whoText.append(name,email,syncLine);who.append(avatar,whoText);
  const menuLogin=button(t('profile.login'),'profile-login',()=>{hideMenu();void signIn();});
  menuLogin.className='pill dark';
  const stats=element('div',{id:'profile-stats'});
  const drawStats=()=>{
    const focused=document.activeElement?.id==='profile-next';
    stats.innerHTML=dashboardHtml(state.target);
    const next=stats.querySelector('#profile-next');
    if(next)next.onclick=()=>{hideMenu();if(next.dataset.target!==state.target)document.querySelector(`#target [data-t="${next.dataset.target}"]`).click();if(state.view!=='cards')switchView('cards');};
    if(focused)(next??closeMenu).focus({preventScroll:true});
  };
  const itemActions=element('div',{class:'pf-actions'});
  itemActions.append(button(t('sync.now'),'sync-now',()=>{hideMenu();if(sync.status().choice)openChoice();else void sync.syncNow();}),
    button(t('sync.logout'),'sync-logout',()=>{hideMenu();signout.showModal();}));
  menu.append(closeMenu,who,menuLogin,stats,itemActions);
  const exportButton=button(t('backup.export'),'backup-export',async()=>{
    hideMenu();try { await downloadBackup(sync.exportRecords()); } catch { showResult('error'); }
  });
  const importButton=button(t('backup.import'),'backup-import',()=>{hideMenu();picker.value='';picker.click();});
  const copiesButton=button(t('backup.copies'),'backup-copies',()=>{hideMenu();void showCopies();});
  const picker=element('input',{id:'backup-file',type:'file',accept:'.json,application/json',hidden:''});
  // Shown only while a copy made because of another device exists.
  const otherNote=element('p',{text:t('backup.recovery'),class:'small',style:'margin:0;',hidden:''});
  menu.insertBefore(otherNote,itemActions);
  itemActions.append(exportButton,importButton,copiesButton,itemActions.querySelector('#sync-logout'));
  menu.append(picker);
  // D111: the destructive item is last, below a divider, in the error colour. One press opens the confirmation.
  const resetButton=button(t('footer.reset'),'reset',()=>{hideMenu();account.focus();onReset?.();});
  resetButton.style.cssText+='color:var(--wrong);';
  menu.append(element('hr',{id:'reset-divider',style:'width:100%;margin:0;border:0;border-top:1px solid var(--line);'}),resetButton);
  async function refreshNote() {
    try { otherNote.hidden=!(await sync.safety.list()).some(copy=>copy.reason==='other-device'); } catch { otherNote.hidden=true; }
  }
  const backupDialog=dialog('backup-dialog',t('backup.import'));
  const title=backupDialog.querySelector('h2');
  const backupMessage=element('p',{'aria-live':'polite'}), details=element('div'),
    backupActions=element('div',{style:'display:flex;flex-wrap:wrap;gap:10px;'});
  let pending=null,busy=false,deleting=null;
  const line=(text,style='')=>element('p',{text,class:'small',style:'margin:0 0 8px;'+style});
  // One dialog for confirmation, results and the list of safety copies.
  function view(heading,message,{confirm=false,remove=false}={}) {
    title.textContent=heading;backupMessage.textContent=message;details.replaceChildren();
    confirmImport.hidden=!confirm;deleteCopy.hidden=!remove;
    cancelBackup.textContent=confirm||remove?t('sync.cancel'):t('backup.close');
    if(!backupDialog.open)backupDialog.showModal();
  }
  function confirmValues(values,{trusted=false,at,copy}={}) {
    pending={values,trusted,copy};sync.safety.hold(copy??null);
    view(t('backup.import'),t('backup.confirm'),{confirm:true});
    details.append(line(t('backup.contents',{time:time(at),...summarize(values)})));
    // D105: Enter must never erase anything by accident.
    cancelBackup.focus();
  }
  const confirmImport=button(t('backup.replace'),'backup-confirm',async()=>{
    if(!pending)return;
    const {values,trusted,copy}=pending;pending=null;busy=true;
    confirmImport.disabled=true;cancelBackup.disabled=true;backupMessage.textContent=t('backup.working');
    try {
      const result=await sync.importRecords(values,current=>downloadBackup(current),{trusted,copy});
      showResult(result.importSuperseded?'superseded':result.replacementPending?'pending':'success',result.unreadable);
    } catch(error) {
      const code=error instanceof BackupError?error.code:'error';
      showResult(code==='large'&&copy?'large_copy':code);
    }
    finally { sync.safety.hold(null);busy=false;confirmImport.disabled=false;cancelBackup.disabled=false;void refreshNote(); }
  });
  const deleteCopy=button(t('backup.delete'),'backup-delete',async()=>{
    const id=deleting;deleting=null;
    try { await sync.safety.remove(id);await showCopies();await refreshNote(); } catch { showResult('safety_read'); }
  });
  const cancelBackup=button(t('sync.cancel'),'backup-cancel',()=>{pending=null;deleting=null;sync.safety.hold(null);backupDialog.close();account.focus();});
  backupActions.append(confirmImport,deleteCopy,cancelBackup);backupDialog.append(backupMessage,details,backupActions);
  backupDialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();else{pending=null;deleting=null;sync.safety.hold(null);}});
  async function showCopies() {
    let copies;
    try { copies=await sync.safety.list(); } catch { showResult('safety_read'); return; }
    // Signed in, an empty list also says where the copies made while signed out are (gate 3, J1).
    const none=sync.status().user?`${t('backup.copies_none')}${t('backup.copies_signed_out')}`:t('backup.copies_none');
    view(t('backup.copies'),copies.length?t('backup.copies_note'):none);
    for(const copy of copies) {
      const row=element('div',{class:'backup-copy',style:'border-top:1px solid var(--line);padding:10px 0;'});
      const open=async action=>{
        try { await action(await sync.safety.get(copy.id)); } catch { showResult('safety_read'); }
      };
      const actions=element('div',{style:'display:flex;flex-wrap:wrap;gap:8px;'});
      actions.append(button(t('backup.copy_export'),undefined,()=>open(found=>downloadBackup(found.values))),
        button(t('backup.copy_restore'),undefined,()=>open(found=>confirmValues(found.values,{trusted:true,at:found.at,copy:found.id}))),
        button(t('backup.delete'),undefined,()=>{
          deleting=copy.id;view(t('backup.copies'),t('backup.delete_confirm'),{remove:true});
          details.append(line(describe(copy)));cancelBackup.focus();
        }));
      row.append(line(describe(copy)),actions);details.append(row);
    }
  }
  const reasons={reset:()=>t('backup.reason_reset'),import:()=>t('backup.reason_import'),file:()=>t('backup.reason_file'),
    'other-device':()=>t('backup.reason_other'),'choose-local':()=>t('backup.reason_server'),
    'choose-server':()=>t('backup.reason_local')};
  const describe=copy=>t('backup.copy',{time:time(copy.at),reason:(reasons[copy.reason]??reasons.import)(),
    cards:copy.cards,reviews:copy.reviews});
  const messages={invalid:()=>t('backup.invalid'),version:()=>t('backup.version'),checksum:()=>t('backup.checksum'),
    storage:()=>t('backup.storage'),online:()=>t('backup.online'),busy:()=>t('backup.busy'),error:()=>t('backup.error'),
    safety:()=>t('backup.safety'),safety_read:()=>t('backup.safety_read'),unsynced:()=>t('backup.unsynced'),
    choice:()=>t('backup.choice'),large:()=>t('backup.large'),large_copy:()=>t('backup.large_copy'),
    superseded:()=>t('backup.superseded'),pending:()=>t('backup.pending'),success:()=>t('backup.success')};
  function showResult(code,unreadable) {
    pending=null;view(t('backup.import'),(messages[code]??messages.error)());
    if(unreadable&&Object.values(unreadable).some(Boolean))details.append(line(t('backup.unreadable',unreadable)));
  }
  picker.onchange=async()=>{
    const file=picker.files?.[0];if(!file)return;
    try {
      // Bound memory use before parsing an untrusted file (raw storage fits well below this).
      if(file.size>50*1024*1024)throw new BackupError('invalid');
      const text=await file.text(),values=await readBackup(text);
      confirmValues(values,{at:JSON.parse(text).createdAt});
    } catch(error) { showResult(error instanceof BackupError?error.code:'error'); }
  };
  hideMenu(); controls.append(statusButton,login,account,menu); bar.append(controls);

  const choice=dialog('sync-choice',t('sync.choose_title'));
  choice.append(element('p',{text:t('sync.choose_body')}));
  const localSummary=element('p',{class:'small'}), serverSummary=element('p',{class:'small'});
  const actions=element('div',{style:'display:flex;flex-wrap:wrap;gap:10px;'});
  async function choose(side) {
    const buttons=[...choice.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
    await sync.choose(side);buttons.forEach(b=>b.disabled=false);
    if(!sync.status().choice)choice.close();
  }
  const cancel=()=>{sync.cancelChoice();choice.close();statusButton.focus();};
  const cancelChoice=button(t('sync.cancel'),'sync-cancel-choice',cancel);
  actions.append(button(t('sync.use_local'),'sync-use-local',()=>choose('local')),
    button(t('sync.use_server'),'sync-use-server',()=>choose('server')),cancelChoice);
  choice.append(localSummary,serverSummary,actions);
  choice.addEventListener('cancel',event=>{event.preventDefault();cancel();});
  const signout=dialog('sync-signout',t('sync.logout'));
  signout.addEventListener('cancel',()=>setTimeout(()=>account.focus()));
  signout.append(element('p',{text:t('sync.logout_confirm')}));
  const signoutActions=element('div',{style:'display:flex;flex-wrap:wrap;gap:10px;'});
  signoutActions.append(button(t('sync.logout'),'sync-confirm-logout',async()=>{signout.close();await sync.signOut();login.focus();}),
    button(t('sync.cancel'),'sync-cancel-logout',()=>{signout.close();account.focus();}));signout.append(signoutActions);

  const notice=element('div',{id:'sync-notice',style:'max-width:760px;margin:auto;padding:12px 16px;font-size:13px;'});
  const noticeText=element('span',{text:t('sync.not_member')}),
    noticeLogout=button(t('sync.logout'),'sync-notice-logout',()=>signout.showModal());
  notice.setAttribute('role','status');notice.append(noticeText,noticeLogout);
  document.querySelector('header').after(notice);
  let shownChoice=null,shownUser=null;
  function openChoice() {
    const st=sync.status();if(!st.choice)return;
    localSummary.textContent=t('sync.summary',{side:t('sync.local'),cards:st.choice.local.cards,time:time(st.choice.local.lastReview)});
    serverSummary.textContent=t('sync.summary',{side:t('sync.server'),cards:st.choice.server.cards,time:time(st.choice.server.lastReview)});
    shownChoice=st.choice;if(!choice.open){choice.showModal();cancelChoice.focus();}
  }
  statusButton.onclick=()=>sync.status().choice?openChoice():sync.status().user?sync.syncNow():signIn();
  const storageNote=document.querySelector('footer [data-i18n="footer.storage_note"]');
  const labels={synced:()=>t('sync.synced'),syncing:()=>t('sync.syncing'),pending:()=>t('sync.syncing'),
    offline:()=>t('sync.offline'),error:()=>t('sync.error'),choice:()=>t('sync.choose_status')};
  const off=sync.subscribe(st=>{
    // A list or confirmation opened by one account must not stay up for another (H1).
    const who=st.user?.id??null;
    const changed=who!==shownUser;
    if(changed){shownUser=who;if(!who)hideMenu();if(backupDialog.open&&!busy){pending=null;deleting=null;sync.safety.hold(null);backupDialog.close();}}
    if(st.user&&st.state==='synced'&&!st.choice&&mark.take())toast(t('profile.welcome',{name:displayName(st.user)}));
    if(st.user){account.dataset.signed=st.choice?'choice':st.state;if(initial(st.user))account.textContent=initial(st.user);else account.innerHTML=PERSON;}
    else{delete account.dataset.signed;account.innerHTML=PERSON;}
    account.setAttribute('aria-label',st.user?t('profile.account_label',{name:displayName(st.user)||t('sync.account')}):t('sync.account'));
    avatar.classList.toggle('in',!!st.user);if(st.user&&initial(st.user))avatar.textContent=initial(st.user);else avatar.innerHTML=PERSON;
    name.textContent=st.user?displayName(st.user):t('profile.signed_out');menuLogin.hidden=!!st.user;
    login.hidden=!!st.user;account.hidden=false;notice.hidden=st.state!=='not-member'&&!st.interrupted;
    noticeText.textContent=st.interrupted?t('backup.interrupted'):t('sync.not_member');noticeLogout.hidden=!!st.interrupted;
    last.hidden=!st.user||st.state==='not-member';
    menu.querySelector('#sync-now').hidden=!st.user||st.state==='not-member';menu.querySelector('#sync-logout').hidden=!st.user;
    email.textContent=st.user?st.user.email??'':t('profile.signed_out_note');last.textContent=t('sync.last',{time:time(st.lastSync)});
    const label=st.choice?()=>t('sync.choose_status'):labels[st.state];
    statusButton.hidden=!label||(!st.user&&st.state!=='error');statusButton.textContent=label?label():'';statusButton.title=statusButton.textContent;
    syncState.hidden=!st.user;syncState.textContent=st.state==='not-member'?t('profile.not_member'):label?label():'';
    // The footer said "only in this browser" also while the records were being synced.
    if(storageNote)storageNote.textContent=st.user&&st.state!=='not-member'?t('profile.storage_synced'):t('footer.storage_note');
    if(!st.user){if(choice.open)choice.close();shownChoice=null;}
    if(st.choice&&shownChoice!==st.choice)openChoice();
    if(!st.choice&&choice.open)choice.close();
    if(!menu.hidden)drawStats();
    keepSelectedTabVisible();
  });
  keepSelectedTabVisible();
  const outside=event=>{if(!controls.contains(event.target))hideMenu();};
  const escape=event=>{if(event.key==='Escape'&&!menu.hidden){hideMenu();account.focus();}};
  const left=event=>{if(!menu.hidden&&!controls.contains(event.target)&&!event.target.closest('dialog'))hideMenu();};
  document.addEventListener('focusin',left);document.addEventListener('click',outside);document.addEventListener('keydown',escape);
  return ()=>{off();document.removeEventListener('focusin',left);document.removeEventListener('click',outside);document.removeEventListener('keydown',escape);};
}
