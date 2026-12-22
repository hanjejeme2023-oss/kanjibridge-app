// D74–D76 / Stage 4 §6. All visible strings come from the Japanese catalog.
import { records, readBackup, RECOVERY_KEY, BackupError } from '../../backup/records.js';
import { downloadBackup } from '../../backup/download.js';
import { S } from '../storage.js';
import { t } from '../../i18n/index.js';
import { keepSelectedTabVisible } from '../nav.js';

const panelStyle = 'border:1px solid var(--line);border-radius:14px;background:var(--paper);color:var(--ink);padding:20px;box-shadow:0 10px 35px #0002;';
const time = value => typeof value === 'string' && Number.isFinite(Date.parse(value))
  ? new Intl.DateTimeFormat('ja-JP',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value)) : t('sync.never');
function element(tag, { id, text, style, ...attrs } = {}) {
  const el = document.createElement(tag);
  if(id) el.id=id; if(text!==undefined) el.textContent=text; if(style) el.style.cssText=style;
  for(const [name,value] of Object.entries(attrs)) el.setAttribute(name,value);
  return el;
}
function button(text, id, action) {
  const b = element('button',{id,text,type:'button',class:'pill',style:'padding:6px 12px;white-space:normal;'});
  b.onclick=action; return b;
}
function dialog(id, title) {
  const d=element('dialog',{id,'aria-labelledby':`${id}-title`,style:panelStyle+'width:min(480px,calc(100vw - 28px));max-height:calc(100dvh - 32px);overflow:auto;'});
  const heading=element('h2',{id:`${id}-title`,text:title,style:'font-size:18px;margin:0 0 12px;'});
  d.append(heading); document.body.append(d); return d;
}

export function initSyncUI(sync) {
  const bar=document.querySelector('header .bar'), nav=document.querySelector('#nav');
  const controls=element('div',{id:'sync-controls',style:'display:flex;flex-direction:row;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:2px;position:relative;flex-shrink:0;max-width:min(26vw,180px);margin-left:auto;'});
  const statusButton=element('button',{id:'sync-status',type:'button',class:'sub small',style:'border:0;padding:0;background:none;font-size:11px;max-width:180px;text-align:right;cursor:pointer;flex-basis:100%;'});
  statusButton.setAttribute('aria-live','polite');
  const login=button(t('sync.login'),'sync-login',()=>sync.signIn());
  const account=button(t('sync.account'),'sync-account',()=>{});
  account.setAttribute('aria-label',t('sync.account'));
  account.textContent='';account.style.cssText+='width:36px;height:32px;padding:6px;';
  account.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 22v-2a8 8 0 0 1 16 0v2"/></svg>';
  account.setAttribute('aria-expanded','false'); account.setAttribute('aria-controls','sync-menu');
  const menu=element('section',{id:'sync-menu','aria-label':t('sync.account'),style:panelStyle+'position:absolute;right:0;top:calc(100% + 8px);width:min(320px,calc(100vw - 28px));z-index:10;max-height:calc(100dvh - 110px);overflow:auto;display:flex;flex-direction:column;gap:12px;align-items:stretch;'});
  // The hidden attribute needs an inline override because the panel uses display:flex.
  const hideMenu=()=>{menu.hidden=true;menu.style.display='none';account.setAttribute('aria-expanded','false');};
  const showMenu=()=>{menu.hidden=false;menu.style.display='flex';account.setAttribute('aria-expanded','true');[...menu.querySelectorAll('button')].find(b=>!b.hidden)?.focus();};
  account.onclick=()=>menu.hidden?showMenu():hideMenu();
  const email=element('div',{style:'overflow-wrap:anywhere;font-size:13px;'});
  const last=element('div',{class:'sub small'});
  menu.append(email,button(t('sync.now'),'sync-now',()=>{hideMenu();if(sync.status().choice)openChoice();else void sync.syncNow();}),last,
    button(t('sync.logout'),'sync-logout',()=>{hideMenu();signout.showModal();}));
  const exportButton=button(t('backup.export'),'backup-export',async()=>{
    hideMenu();try { await downloadBackup(records()); } catch { showResult('error'); }
  });
  const importButton=button(t('backup.import'),'backup-import',()=>{hideMenu();picker.value='';picker.click();});
  const recoveryButton=button(t('backup.recovery_export'),'backup-recovery-export',async()=>{
    hideMenu();try { const values=S.get(RECOVERY_KEY,[])[Number(recoverySelect.value)]?.values;if(!values)throw new Error('missing recovery');await downloadBackup(values); } catch { showResult('error'); }
  });
  const picker=element('input',{id:'backup-file',type:'file',accept:'.json,application/json',hidden:''});
  const recoverySelect=element('select',{id:'backup-recovery-select','aria-label':t('backup.recovery_select'),style:'max-width:100%;'});
  const recoveryNote=element('p',{text:t('backup.recovery'),class:'small',style:'margin:0;'});
  menu.insertBefore(exportButton,menu.querySelector('#sync-logout'));
  menu.insertBefore(importButton,menu.querySelector('#sync-logout'));
  menu.insertBefore(recoveryNote,menu.querySelector('#sync-logout'));
  menu.insertBefore(recoverySelect,menu.querySelector('#sync-logout'));
  menu.insertBefore(recoveryButton,menu.querySelector('#sync-logout'));
  menu.append(picker);
  const backupDialog=dialog('backup-dialog',t('backup.import'));
  const backupMessage=element('p',{'aria-live':'polite'}), backupActions=element('div',{style:'display:flex;flex-wrap:wrap;gap:10px;'});
  const confirmImport=button(t('backup.replace'),'backup-confirm',async()=>{
    if(!pendingValues)return;
    const values=pendingValues;pendingValues=null;busy=true;
    confirmImport.disabled=true;cancelBackup.disabled=true;backupMessage.textContent=t('backup.working');
    try {
      const result=await sync.importRecords(values,current=>downloadBackup(current));
      showResult(result.importSuperseded?'superseded':result.replacementPending?'pending':'success');
    } catch(error) { showResult(error instanceof BackupError?error.code:'error'); }
    finally { busy=false;confirmImport.disabled=false;cancelBackup.disabled=false; }
  });
  const cancelBackup=button(t('sync.cancel'),'backup-cancel',()=>{pendingValues=null;backupDialog.close();account.focus();});
  backupActions.append(confirmImport,cancelBackup);backupDialog.append(backupMessage,backupActions);
  let pendingValues=null,busy=false;
  backupDialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();else pendingValues=null;});
  const messages={invalid:()=>t('backup.invalid'),version:()=>t('backup.version'),checksum:()=>t('backup.checksum'),
    storage:()=>t('backup.storage'),online:()=>t('backup.online'),busy:()=>t('backup.busy'),error:()=>t('backup.error'),
    superseded:()=>t('backup.superseded'),pending:()=>t('backup.pending'),success:()=>t('backup.success')};
  function showResult(code) {
    pendingValues=null;confirmImport.hidden=true;backupMessage.textContent=(messages[code]??messages.error)();
    if(!backupDialog.open)backupDialog.showModal();
  }
  picker.onchange=async()=>{
    const file=picker.files?.[0];if(!file)return;
    try {
      // Bound memory use before parsing an untrusted file (raw storage fits well below this).
      if(file.size>50*1024*1024)throw new BackupError('invalid');
      pendingValues=await readBackup(await file.text());
      confirmImport.hidden=false;backupMessage.textContent=t('backup.confirm');backupDialog.showModal();confirmImport.focus();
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
  actions.append(button(t('sync.use_local'),'sync-use-local',()=>choose('local')),
    button(t('sync.use_server'),'sync-use-server',()=>choose('server')),button(t('sync.cancel'),'sync-cancel-choice',cancel));
  choice.append(localSummary,serverSummary,actions);
  choice.addEventListener('cancel',event=>{event.preventDefault();cancel();});
  const signout=dialog('sync-signout',t('sync.logout'));
  signout.append(element('p',{text:t('sync.logout_confirm')}));
  const signoutActions=element('div',{style:'display:flex;flex-wrap:wrap;gap:10px;'});
  signoutActions.append(button(t('sync.logout'),'sync-confirm-logout',async()=>{signout.close();await sync.signOut();login.focus();}),
    button(t('sync.cancel'),'sync-cancel-logout',()=>signout.close()));signout.append(signoutActions);

  const notice=element('div',{id:'sync-notice',style:'max-width:760px;margin:auto;padding:12px 16px;font-size:13px;'});
  notice.setAttribute('role','status');notice.append(element('span',{text:t('sync.not_member')}),
    button(t('sync.logout'),'sync-notice-logout',()=>signout.showModal()));
  document.querySelector('header').after(notice);
  let shownChoice=null;
  function openChoice() {
    const st=sync.status();if(!st.choice)return;
    localSummary.textContent=t('sync.summary',{side:t('sync.local'),cards:st.choice.local.cards,time:time(st.choice.local.lastReview)});
    serverSummary.textContent=t('sync.summary',{side:t('sync.server'),cards:st.choice.server.cards,time:time(st.choice.server.lastReview)});
    shownChoice=st.choice;if(!choice.open)choice.showModal();
  }
  statusButton.onclick=()=>sync.status().choice?openChoice():sync.status().user?sync.syncNow():sync.signIn();
  const labels={synced:()=>t('sync.synced'),syncing:()=>t('sync.syncing'),pending:()=>t('sync.syncing'),
    offline:()=>t('sync.offline'),error:()=>t('sync.error'),choice:()=>t('sync.choose_status')};
  const off=sync.subscribe(st=>{
    controls.style.maxWidth=st.user?'min(26vw,180px)':'min(40vw,180px)';
    login.hidden=!!st.user;account.hidden=false;notice.hidden=st.state!=='not-member';
    email.hidden=!st.user;last.hidden=!st.user;
    menu.querySelector('#sync-now').hidden=!st.user;menu.querySelector('#sync-logout').hidden=!st.user;
    recoveryNote.hidden=!st.recovery;recoveryButton.hidden=!st.recovery;recoverySelect.hidden=!st.recovery;
    const copies=S.get(RECOVERY_KEY,[]);
    if(Array.isArray(copies)&&recoverySelect.options.length!==copies.length) {
      recoverySelect.replaceChildren(...copies.map((copy,i)=>element('option',{value:String(i),text:time(copy.at)})));
      recoverySelect.value=String(copies.length-1);
    }
    email.textContent=st.user?.email??'';last.textContent=t('sync.last',{time:time(st.lastSync)});
    const label=st.choice?()=>t('sync.choose_status'):labels[st.state];
    statusButton.hidden=!label||(!st.user&&st.state!=='error');statusButton.textContent=label?label():'';
    if(!st.user){hideMenu();if(choice.open)choice.close();shownChoice=null;}
    if(st.choice&&shownChoice!==st.choice)openChoice();
    if(!st.choice&&choice.open)choice.close();
    layout();
  });
  const media=matchMedia('(max-width:760px)');
  function layout() {
    // Parity tests hide this approved addition and restore the old header explicitly.
    if(getComputedStyle(controls).display==='none')return;
    if(innerWidth<=760){
      bar.style.cssText='height:auto;min-height:60px;flex-wrap:wrap;row-gap:6px;padding-top:8px;padding-bottom:8px;';
      nav.style.cssText='order:5;flex-basis:100%;width:100%;flex-shrink:0;';
      bar.querySelector('.logo').style.flex='1';
    }else{
      bar.removeAttribute('style');nav.removeAttribute('style');bar.querySelector('.logo').removeAttribute('style');
    }
    keepSelectedTabVisible();
  }
  const resize=()=>layout();window.addEventListener('resize',resize);media.addEventListener('change',resize);layout();
  const outside=event=>{if(!controls.contains(event.target))hideMenu();};
  const escape=event=>{if(event.key==='Escape'&&!menu.hidden){hideMenu();account.focus();}};
  document.addEventListener('click',outside);document.addEventListener('keydown',escape);
  return ()=>{off();window.removeEventListener('resize',resize);media.removeEventListener('change',resize);
    document.removeEventListener('click',outside);document.removeEventListener('keydown',escape);};
}
