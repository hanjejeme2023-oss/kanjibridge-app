// Device-only diagnostics: bounded codes, no answers, account data, URLs or error messages.
import { S } from './storage.js';
export const DEBUG_KEY = 'kb_debug_log';
const events = new Set(['render-reset','sync-start','sync-end','sync-error','sync-apply','error']);
const reasons = new Set(['queue','practice','undo','startup','target','day','sync','urgent','connect','storage','apply','replacement','runtime']);
export function createDebugLog(storage = S, now = Date.now) {
  return (event, reason) => {
    if (!events.has(event) || !reasons.has(reason)) return;
    // Diagnostics must never interrupt study or recursively notify the sync outbox.
    try {
      const old = storage.get(DEBUG_KEY, []);
      const rows = (Array.isArray(old) ? old : []).filter(r => r && Number.isFinite(r.at) &&
        events.has(r.event) && reasons.has(r.reason)).map(({at,event,reason}) => ({at,event,reason}));
      storage.silence(() => storage.set(DEBUG_KEY, [...rows.slice(-199), {at:now(),event,reason}]));
    } catch { /* Quota/private-mode failures are harmless. */ }
  };
}
export const debugLog = createDebugLog();
