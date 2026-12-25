import { test, expect } from '@playwright/test';
import { fakeServer } from '../unit/sync/helpers.js';
import { openSyncApp, grade, reviewRows } from './lib/sync.js';

process.env.TZ='Asia/Tokyo';
test.setTimeout(45000);
const opened=[];
const open=async(...args)=>{const app=await openSyncApp(...args);opened.push(app);return app;};
// D119: on a phone the card settings (autoplay too) are behind one button.
const showSettings=async(...apps)=>{for(const app of apps)await app.page.locator('#toolbar-more').click();};
test.afterEach(async()=>{for(const app of opened.splice(0))await app.close();});

// One Chromium regression first: the answer must be the very same DOM node after real incoming rows.
test('UI stability during sync: other-device review/daily/settings and own acknowledgements',async({browser})=>{
  const server=fakeServer(),a=await open(browser,server),b=await open(browser,server);
  await showSettings(a,b);
  await a.page.locator('#gvi').fill('my answer');await a.page.locator('#flip').click();
  const key=await a.page.locator('#cardbox .stage').getAttribute('data-card');
  await a.page.evaluate(()=>{window.__stableAnswer=document.querySelector('#cardbox .stage');window.__stableHTML=window.__stableAnswer.outerHTML;});
  // B reviews the exact card currently revealed on A; daily and card/log rows arrive together.
  await grade(b.page,4);await b.sync();await a.sync();
  await expect(a.page.locator('#cardbox .reveal')).toBeVisible();
  await expect(a.page.locator('#cardbox .stage')).toHaveAttribute('data-card',key);
  expect(await a.page.evaluate(()=>document.querySelector('#cardbox .stage')===window.__stableAnswer&&window.__stableAnswer.outerHTML===window.__stableHTML)).toBe(true);
  await b.page.locator('#autoplay').click();await b.page.locator('#mute').click();await b.sync();await a.sync();
  expect(await a.page.evaluate(()=>document.querySelector('#cardbox .stage')===window.__stableAnswer)).toBe(true);
  await a.page.locator('#autoplay').click();await a.sync(); // own push and inclusive pull/ack
  expect(await a.page.evaluate(()=>document.querySelector('#cardbox .stage')===window.__stableAnswer)).toBe(true);
  await a.page.locator('#cardbox [data-r="2"]').click();await a.sync();await b.sync();
  expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(2);
  expect(await reviewRows(a)).toHaveLength(2);expect(await a.value('kb_fsrs_vi')).toEqual(await b.value('kb_fsrs_vi'));
});

const remember=page=>page.evaluate(()=>{
  window.__stableAnswer=document.querySelector('#cardbox .stage');
  window.__stableHTML=window.__stableAnswer.outerHTML;
  window.__speechCount=window.__speech.length;
});
const unchanged=async page=>{
  expect(await page.evaluate(()=>document.querySelector('#cardbox .stage')===window.__stableAnswer&&
    window.__stableAnswer.outerHTML===window.__stableHTML&&window.__speech.length===window.__speechCount)).toBe(true);
};

test('repeated pulls throughout a review session keep input, focus, answer, audio and undo',async({browser})=>{
  const server=fakeServer(),a=await open(browser,server),b=await open(browser,server);
  await showSettings(a,b);
  // Another device changes settings repeatedly during the question and answer of four cards.
  for(let i=0;i<4;i++){
    const input=a.page.locator('#gvi');await input.fill(`answer ${i}`);await input.focus();
    await remember(a.page);
    await b.page.locator('#autoplay').click();await b.sync();await a.sync();
    await unchanged(a.page);await expect(input).toHaveValue(`answer ${i}`);await expect(input).toBeFocused();
    await a.page.locator('#flip').click();await remember(a.page);
    for(let j=0;j<3;j++){
      await b.page.locator('#mute').click();await b.sync();await a.sync();
      await unchanged(a.page);
    }
    await a.page.locator('#cardbox [data-r="3"]').click();
  }
  await a.page.locator('#undo-cards').click();
  await expect(a.page.locator('#cardbox .reveal')).toBeVisible();await remember(a.page);
  await b.page.locator('#autoplay').click();await b.sync();await a.sync();await unchanged(a.page);
  expect(await reviewRows(a)).toHaveLength(3);
  await a.page.locator('#cardbox [data-r="2"]').click();await a.sync();
  expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(4);
});

test('synced target and dayStart defer transitions until the learner finishes',async({browser})=>{
  const {defaults}=await import('../../src/app/srs/config.js');
  const server=fakeServer(),a=await open(browser,server),remote=server.client('a');
  await a.page.locator('#gvi').fill('before day boundary');await remember(a.page);
  await remote.pushItems('a',[
    {kind:'setting',item_id:'target',value:'zh',deleted:false},
    {kind:'setting',item_id:'srs_cfg',value:{v:1,deck:{...defaults,dayStart:12}},deleted:false},
  ]);
  await a.sync();await unchanged(a.page);await expect(a.page.locator('#target [data-t="vi"]')).toHaveClass('on');
  await a.page.locator('#flip').click();await expect(a.page.locator('#cardbox .reveal')).toBeVisible();await remember(a.page);
  await remote.pushItems('a',[{kind:'setting',item_id:'srs_cfg',value:{v:1,deck:{...defaults,dayStart:4}},deleted:false}]);
  await a.sync();await unchanged(a.page);
  await a.page.evaluate(()=>{window.dispatchEvent(new Event('focus'));document.dispatchEvent(new Event('visibilitychange'));});
  await a.sync();await unchanged(a.page);
  await a.page.locator('#cardbox [data-r="3"]').click();
  await expect(a.page.locator('#cardbox .stage')).toHaveAttribute('data-card',/:zh:r$/);
  await expect(a.page.locator('#target [data-t="zh"]')).toHaveClass('on');
  expect(await a.page.locator('#prog').evaluate(el=>parseFloat(el.style.width))).toBeGreaterThan(0);
});

test('debounce, five-minute, focus, visibility and pagehide pulls preserve a revealed card',async({browser})=>{
  const server=fakeServer(),a=await open(browser,server,{clock:true}),remote=server.client('a');
  await a.page.locator('#flip').click();await remember(a.page);
  let remoteValue=false;
  const incoming=async()=>{
    // A trigger that comes while a sync is still finishing joins that sync, so let it end first.
    await a.sync();
    remoteValue=!remoteValue;
    await remote.pushItems('a',[{kind:'setting',item_id:'ex_open',value:remoteValue,deleted:false}]);
  };
  await incoming();await a.page.locator('#mute').click();
  await a.page.clock.fastForward(2100);
  await expect.poll(()=>a.value('kb_ex_open')).toBe(remoteValue);await unchanged(a.page);
  await incoming();await a.page.clock.fastForward(300000);
  await expect.poll(()=>a.value('kb_ex_open')).toBe(remoteValue);await unchanged(a.page);
  for(const event of ['focus','visibilitychange','pagehide','hidden']){
    await incoming();
    await a.page.evaluate(event=>{
      if(event==='hidden'){Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));}
      else (event==='visibilitychange'?document:window).dispatchEvent(new Event(event));
    },event);
    await expect.poll(()=>a.value('kb_ex_open')).toBe(remoteValue);await unchanged(a.page);
    if(event==='hidden')await a.page.evaluate(()=>{delete document.visibilityState;});
  }
  const events=await a.value('kb_debug_log');
  expect(events.some(r=>r.event==='sync-start'&&r.reason==='urgent')).toBe(true);
  expect(JSON.stringify(server.rows())).not.toContain('kb_debug_log');
});

test('signed-out session keeps the answer through focus and five-minute events',async({browser})=>{
  const server=fakeServer(),a=await open(browser,server,{user:null,clock:true});
  await a.page.locator('#flip').click();await remember(a.page);
  await a.page.clock.fastForward(300000);
  await a.page.evaluate(()=>{window.dispatchEvent(new Event('focus'));window.dispatchEvent(new Event('pagehide'));document.dispatchEvent(new Event('visibilitychange'));});
  await a.sync();await unchanged(a.page);expect(await a.value('kb_sync_state')).toBeNull();
  await a.page.locator('#cardbox [data-r="2"]').click();await a.page.locator('#undo-cards').click();
  await expect(a.page.locator('#cardbox .reveal')).toBeVisible();expect(server.rows().logs).toHaveLength(0);
});

test('listening answer stays open when synced listening is turned off; no repeated audio or cancellation',async({browser})=>{
  const {model}=await import('./lib/i18n.js');
  const id=model.SRS_ORDER.vi[0],now=Date.parse('2026-11-24T10:00:00+09:00')/60000;
  const config={v:1,newPerDay:{main:{vi:0,zh:0}},listening:{vi:true,zh:true}};
  const server=fakeServer(),a=await open(browser,server,{storage:{kb_mute:true,kb_srs_cfg:config,
    kb_fsrs_vi:{[`${id}:l`]:[now-1,1,2500,2,1,0,0,now-1440]}}}),remote=server.client('a');
  await expect(a.page.locator('#lplay')).toBeVisible();
  expect(await a.page.evaluate(()=>window.__speech.length)).toBe(1);
  await a.page.evaluate(()=>{window.__cancels=0;speechSynthesis.cancel=()=>window.__cancels++;});
  await remember(a.page);
  await remote.pushItems('a',[{kind:'setting',item_id:'auto',value:false,deleted:false}]);await a.sync();
  await unchanged(a.page);expect(await a.page.evaluate(()=>window.__cancels)).toBe(0);
  await a.page.locator('#flip').click();await remember(a.page);
  await remote.pushItems('a',[{kind:'setting',item_id:'srs_cfg',value:{...config,listening:{vi:false,zh:true}},deleted:false}]);await a.sync();
  await unchanged(a.page);
  await a.page.locator('#cardbox [data-r="2"]').click();await expect(a.page.locator('#cardbox .done')).toBeVisible();
});

test('practice card and revealed false-friend Learn card survive incoming rows',async({browser})=>{
  const {model}=await import('./lib/i18n.js');
  const id=model.SRS_ORDER.vi[0],now=Date.parse('2026-11-24T10:00:00+09:00')/60000;
  const server=fakeServer(),a=await open(browser,server,{storage:{kb_srs_cfg:{v:1,newPerDay:{main:{vi:0}}},
    kb_fsrs_vi:{[`${id}:r`]:[now+1440,1,2500,2,1,0,0,now-1]}}}),remote=server.client('a');
  await a.page.locator('[data-srs-act="practice"]').click();await a.page.locator('#flip').click();await remember(a.page);
  await remote.pushItems('a',[{kind:'setting',item_id:'auto',value:false,deleted:false}]);await a.sync();await unchanged(a.page);
  await a.page.locator('#cardbox [data-r="2"]').click();await expect(a.page.locator('#cardbox .done')).toBeVisible();
  expect(await reviewRows(a)).toHaveLength(0);
  await a.page.locator('#nav [data-v="ff"]').click();await a.page.locator('#ffmode [data-m="cards"]').click();
  await a.page.locator('#ffstart').click();await a.page.locator('#fflist [data-ff-card]').click();
  await a.page.evaluate(()=>{window.__ffNode=document.querySelector('#fflist .ff-card');window.__ffHTML=window.__ffNode.outerHTML;});
  await remote.pushItems('a',[{kind:'setting',item_id:'auto',value:true,deleted:false}]);await a.sync();
  expect(await a.page.evaluate(()=>document.querySelector('#fflist .ff-card')===window.__ffNode&&window.__ffNode.outerHTML===window.__ffHTML)).toBe(true);
  await a.page.locator('#fflist [data-ff-r="3"]').click();await a.sync();expect(await reviewRows(a)).toHaveLength(1);
});
