// This module exists only in --mode sync-test builds. No network/keys are used.
export function browserBackend() {
  const listeners = new Set();
  const call = (method,...args) => {
    if (!navigator.onLine) return Promise.reject(new Error('offline'));
    return window.__KB_BACKEND_CALL__(method,args);
  };
  return {
    session: () => call('session'),
    onAuth(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    async signIn() { const user = await call('signIn'); for (const fn of listeners) fn(user); },
    async signOut() { await call('signOut'); for (const fn of listeners) fn(null); },
    member: (...args) => call('member',...args),
    ensureProfile: (...args) => call('ensureProfile',...args),
    pullItems: (...args) => call('pullItems',...args),
    pullLogs: (...args) => call('pullLogs',...args),
    pushItems: (...args) => call('pushItems',...args),
    generation: (...args) => call('generation',...args),
    replaceDataset: (...args) => call('replaceDataset',...args),
    pushLogs: (...args) => call('pushLogs',...args),
  };
}
