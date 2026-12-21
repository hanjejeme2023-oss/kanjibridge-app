import { createEngine } from './engine.js';
import { createLocal } from './local.js';
import { createSupabaseBackend } from './client.js';
import { deck, listeningOn } from '../app/srs/config.js';

export async function initSync({ onData = () => {}, returnTo = () => location.href } = {}) {
  let backend = null;
  if (import.meta.env.MODE === 'sync-test') {
    const { browserBackend } = await import('../../tests/browser/lib/sync-runtime.js');
    backend = browserBackend();
  } else if (import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY) {
    const { createClient } = await import('@supabase/supabase-js');
    backend = createSupabaseBackend(createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY,
      { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' } }), returnTo);
  }
  const sync = createEngine({ backend, local: createLocal(), options: deck, listening: listeningOn,
    online: () => navigator.onLine, onData });
  const run = () => { void sync.syncNow(); };
  const focus = () => { if (document.visibilityState === 'visible') run(); };
  const events = [[window,'focus',focus], [window,'online',run], [window,'offline',run],
    [window,'pagehide',run], [document,'visibilitychange',run]];
  for (const [target,event,fn] of events) target.addEventListener(event,fn);
  const interval = setInterval(focus,300000);
  const stop = sync.stop;
  sync.stop = () => { clearInterval(interval); for (const [target,event,fn] of events) target.removeEventListener(event,fn); stop(); };
  if (import.meta.env.MODE === 'sync-test') window.__KB_SYNC_TEST__ = sync;
  void sync.start();
  return sync;
}
