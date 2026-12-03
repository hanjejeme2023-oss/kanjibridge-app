// In-memory localStorage for SRS unit tests. `quota` limits the total characters (names + values).
export class FakeStorage {
  constructor(quota = Infinity) { this.map = new Map(); this.quota = quota; this.fail = null; }
  get length() { return this.map.size; }
  key(i) { return [...this.map.keys()][i] ?? null; }
  getItem(key) { return this.map.has(key) ? this.map.get(key) : null; }
  setItem(key, value) {
    const text = String(value);
    if (this.fail && this.fail(key)) {
      const error = new Error('QuotaExceededError');
      error.name = 'QuotaExceededError';
      throw error;
    }
    const used = this.used() - (this.map.has(key) ? key.length + this.map.get(key).length : 0);
    if (used + key.length + text.length > this.quota) {
      const error = new Error('QuotaExceededError');
      error.name = 'QuotaExceededError';
      throw error;
    }
    this.map.set(key, text);
  }
  removeItem(key) { this.map.delete(key); }
  clear() { this.map.clear(); }
  used() { let sum = 0; for (const [k, v] of this.map) sum += k.length + v.length; return sum; }
  json(key) { const v = this.getItem(key); return v === null ? undefined : JSON.parse(v); }
}

// Installs a fresh FakeStorage as globalThis.localStorage and returns it.
export function installStorage(quota) {
  const storage = new FakeStorage(quota);
  globalThis.localStorage = storage;
  return storage;
}
