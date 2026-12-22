import { createEngine } from './engine.js';
import { createLocal } from './local.js';
import { createSupabaseBackend } from './client.js';
import { deck, listeningOn } from '../app/srs/config.js';
import { createIndexedDbVault } from '../backup/safety.js';

export async function initSync({ onData = () => {}, returnTo = () => location.href, vault = createIndexedDbVault() } = {}) {
  let backend = null;
  if (import.meta.env.MODE === 'sync-test') {
    const { browserBackend } = await import('../../tests/browser/lib/sync-runtime.js');
    backend = browserBackend();
  } else if (import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY) {
    const { createClient } = await import('@supabase/supabase-js');
    backend = createSupabaseBackend(createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY,
      { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' },
        global: { fetch: (input, init = {}) => fetch(input, { ...init,
          keepalive: document.visibilityState === 'hidden' && typeof init.body === 'string' &&
            new TextEncoder().encode(init.body).length < 48000 }) } }), returnTo);
  }
  const sync = createEngine({ backend, local: createLocal(), options: deck, listening: listeningOn,
    online: () => navigator.onLine, onData, vault });
  const run = () => { void sync.syncNow(); };
  const leave = () => { void sync.syncNow({ urgent: true }); };
  const visibility = () => document.visibilityState === 'hidden' ? leave() : run();
  const focus = () => { if (document.visibilityState === 'visible') run(); };
  const events = [[window,'focus',focus], [window,'online',run], [window,'offline',run],
    [window,'pagehide',leave], [document,'visibilitychange',visibility]];
  for (const [target,event,fn] of events) target.addEventListener(event,fn);
  const interval = setInterval(focus,300000);
  const stop = sync.stop;
  sync.stop = () => { clearInterval(interval); for (const [target,event,fn] of events) target.removeEventListener(event,fn); stop(); };
  if (import.meta.env.MODE === 'sync-test') window.__KB_SYNC_TEST__ = sync;
  void sync.start();
  return sync;
}
