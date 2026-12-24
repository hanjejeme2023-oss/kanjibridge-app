// Exercise the real incoming-data callback with the same fake backend as browser sync.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { render } from '../../../src/app/nav.js';
import { state } from '../../../src/app/state.js';
import { S } from '../../../src/app/storage.js';
import { refreshSyncedState } from '../../../src/app/sync-state.js';
import { createEngine } from '../../../src/sync/engine.js';
import { createLocal } from '../../../src/sync/local.js';
import { device, fakeServer, review } from './helpers.js';
import { emptyDay } from '../../../src/app/srs/today.js';
import { installStorage } from '../srs/fake-storage.js';

vi.mock('../../../src/app/nav.js', () => ({ render: vi.fn(), updateCounts: vi.fn() }));
vi.mock('../../../src/app/views/cards.js', () => ({ refreshSyncedCards: vi.fn(), topStat: vi.fn() }));
vi.mock('../../../src/app/ui/speech.js', () => ({ syncMute: vi.fn(), syncAuto: vi.fn(), stopSpeech: vi.fn() }));
vi.mock('../../../src/app/dom.js', () => ({ $$: () => [] }));
vi.mock('../../../src/app/data/instance.js', () => ({ model: { ALL_WORD_IDS: new Set(), PASSAGE_IDS: new Set(), GLYPH_IDS: new Set() } }));
const devices=[];
beforeEach(() => {
  installStorage();vi.clearAllMocks();
  for (const key of Object.keys(state)) delete state[key];
  Object.assign(state,{view:'cards',screen:'cards',target:'vi',targetRaw:'vi',cur:{key:'w0001:vi:r'},flipped:true,
    guess:'typed answer',previews:[1,2,3,4],revealAt:123,shownAt:100,played:true,undone:'w0001:vi:r',
    ffbatch:{keys:['f0001:vi:f']},ffcur:'f0001:vi:f',ffflipped:true,ffprev:[1,2,3,4],ffUndone:'f0001:vi:f'});
});
afterEach(() => { for (const d of devices.splice(0)) d.engine.stop(); });
for (const kind of ['review','same-card review','daily','settings','own push/ack']) it(`incoming ${kind} keeps the current answer and undo/session state`,async()=>{
  const server=fakeServer();
  const local=createLocal(S,()=>Date.UTC(2026,11,21,12));
  const a={storage:S,local,engine:createEngine({backend:server.client('a'),local,onData:refreshSyncedState})};
  devices.push(a);await a.engine.start();
  const b=await device(server);devices.push(b);
  const before=structuredClone(state);
  if(kind==='same-card review')review(b,'w0001:vi:r');
  if(kind==='review')review(b,'w0002:vi:r');
  if(kind==='daily'){const day=emptyDay('2026-12-21');day.vi.new=['w0002'];b.storage.set('kb_srs_day',day);}
  if(kind==='settings')b.storage.set('kb_target','zh');
  if(kind==='own push/ack')a.storage.set('kb_mute',true);
  await b.engine.syncNow();await a.engine.syncNow();
  for(const key of ['cur','flipped','guess','previews','shownAt','revealAt','played','undone','target','ffbatch','ffcur','ffflipped','ffprev','ffUndone'])expect(state[key],key).toEqual(before[key]);
  expect(render).not.toHaveBeenCalled();
  // A real materialization must reach the callback, not just an empty sync.
  if(kind.includes('review'))expect(a.local.logs()).toHaveLength(1);
  if(kind==='daily')expect(a.storage.get('kb_srs_day').vi.new).toContain('w0002');
  if(kind==='settings')expect(a.storage.get('kb_target')).toBe('zh');
});

it('an explicit dataset replacement clears active card/practice/undo/quiz memory and renders the imported state',()=>{
  Object.assign(state,{screen:'practice',practice:{keys:['old']},quiz:{old:true}});
  S.set('kb_target','zh');
  refreshSyncedState({replace:true});
  expect(state).toMatchObject({screen:'cards',practice:null,cur:null,flipped:false,guess:'',undone:null,
    ffcur:null,ffprev:null,ffbatch:null,ffUndone:null,quiz:null,target:'zh'});
  expect(render).toHaveBeenCalledTimes(1);
});
