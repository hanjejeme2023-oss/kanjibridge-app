import { expect, devices } from '@playwright/test';
import { init, jsonStorage } from './i18n.js';
import { isAbortedFontError } from './console-errors.js';

export async function openSyncApp(browser, server, { user = 'a', storage = {}, width = 390, query = '', clock = false } = {}) {
  const backend = server.client(user), errors = [], aborted = [];
  const {userAgent,isMobile,hasTouch,deviceScaleFactor}=devices['iPhone 13'];
  const phone = browser.browserType().name()==='webkit' ? {userAgent,isMobile,hasTouch,deviceScaleFactor} : {};
  const context = await browser.newContext({ ...phone, viewport:{width,height:800}, locale:'ja-JP', timezoneId:'Asia/Tokyo', reducedMotion:'reduce' });
  try {
    await context.exposeBinding('__KB_BACKEND_CALL__', (_source,method,args) => {
      if (!['session','signIn','signOut','member','ensureProfile','pullItems','pullLogs','pushItems','pushLogs','generation','replaceDataset'].includes(method)) throw new Error('unknown test method');
      return backend[method](...args);
    });
    await context.addInitScript(init,{storage:jsonStorage({kb_sm2_version:1,...storage}),storageUnavailable:false,noVoices:false,voicesAfter:0,voicesEvent:true});
    await context.route('**/*',route => {
      const url = new URL(route.request().url());
      if (url.hostname==='127.0.0.1') return route.continue();
      aborted.push(url.href); return route.abort();
    });
    const page=await context.newPage(); page.on('pageerror',error=>errors.push(String(error)));
    page.on('console',message=>{if(message.type()==='error'&&!isAbortedFontError(message,aborted))errors.push(message.text());});
    const time = new Date('2026-11-24T10:00:00+09:00');
    if (clock) { await page.clock.install({time}); await page.clock.pauseAt(time); }
    else await page.clock.setFixedTime(time);
    await page.goto(`http://127.0.0.1:${Number(process.env.KB_SYNC_TEST_PORT||4412)}/app/${query}`);
    await page.locator('#cardbox .stage, #cardbox .done').waitFor({state:'attached'});
    await expect.poll(()=>page.evaluate(()=>window.__KB_SYNC_TEST__?.status().state)).not.toBeUndefined();
    await expect.poll(()=>page.evaluate(()=>window.__KB_SYNC_TEST__.status().state)).not.toBe('syncing');
    return {page,context,backend,
      status:()=>page.evaluate(()=>window.__KB_SYNC_TEST__.status()),
      async sync() {
        await expect.poll(()=>page.evaluate(()=>typeof window.__KB_SYNC_TEST__?.syncNow)).toBe('function');
        for(let i=0;i<3;i++) await page.evaluate(()=>window.__KB_SYNC_TEST__.syncNow()); },
      choose:side=>page.evaluate(side=>window.__KB_SYNC_TEST__.choose(side),side),
      value:key=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key),
      async close() { try { expect(errors).toEqual([]); } finally { await context.close(); } },
    };
  } catch(error) { await context.close(); throw error; }
}
export async function grade(page,rating=3) {
  await page.locator('#flip').click(); await page.locator(`#cardbox [data-r="${rating-1}"]`).click();
}
export async function reviewRows(app) {
  return app.page.evaluate(()=>Object.keys(localStorage).filter(k=>/^kb_revlog_/.test(k)).flatMap(k=>JSON.parse(localStorage.getItem(k))));
}
