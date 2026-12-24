// Only this adapter knows Supabase table names and wire envelopes.
// Reference: https://supabase.com/docs/reference/javascript/auth-signinwithoauth
export function createSupabaseBackend(client, redirect = () => location.href) {
  const checked = async query => {
    const { data, error } = await query;
    if (error) throw new Error('backend request failed');
    return data;
  };
  const quote = value => JSON.stringify(String(value));
  const encodeItem = ({ kind, item_id, value, deleted, heads }) => ({ kind, item_id, deleted,
    value: kind === 'card' ? { state: value, logs: heads ?? [] } : value });
  const decodeItem = row => row.kind === 'card' ? { ...row, value: row.value.state, heads: row.value.logs ?? [] } : row;
  async function pull(table, userId, cursor, ids) {
    const rows = []; let last = null;
    for (;;) {
      let query = client.from(table).select('*').eq('user_id', userId).order('updated_at');
      for (const id of ids) query = query.order(id);
      if (last) {
        // Keyset pagination survives rows moving forward while another device writes.
        const terms = [`updated_at.gt.${quote(last.updated_at)}`];
        for (let i = 0; i < ids.length; i++) terms.push(`and(updated_at.eq.${quote(last.updated_at)},${
          ids.slice(0,i).map(k => `${k}.eq.${quote(last[k])}`).concat(`${ids[i]}.gt.${quote(last[ids[i]])}`).join(',')})`);
        query = query.or(terms.join(','));
      } else if (cursor) query = query.gte('updated_at', cursor); // inclusive boundary: no tied timestamp is lost
      const page = await checked(query.limit(500));
      rows.push(...page);
      if (page.length < 500) return rows;
      last = page.at(-1);
    }
  }
  const wireLog = ({ log_id, card_key, reviewed_at, payload, deleted }) => ({ log_id, card_key, reviewed_at, payload, deleted });
  return {
    async session() { const { data, error } = await client.auth.getSession(); if (error) throw new Error('session failed'); return data.session?.user ?? null; },
    onAuth(fn) { const { data } = client.auth.onAuthStateChange((_event, session) => fn(session?.user ?? null));
      return () => data.subscription.unsubscribe(); },
    async signIn() { const { error } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirect() } });
      if (error) throw new Error('sign-in failed'); },
    async signOut() { const { error } = await client.auth.signOut({ scope: 'local' }); if (error) throw new Error('sign-out failed'); },
    async member(userId) { return (await checked(client.from('members').select('user_id').eq('user_id', userId))).length === 1; },
    async ensureProfile(userId) {
      await checked(client.from('profiles').upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true }));
    },
    async pullItems(userId, cursor) { return (await pull('items', userId, cursor, ['kind', 'item_id'])).map(decodeItem); },
    pullLogs: (userId, cursor) => pull('review_logs', userId, cursor, ['log_id']),
    async generation(userId) { return checked(client.rpc('sync_generation',{expected_user_id:userId})); },
    async pushItems(userId, rows, generation) {
      const data = await checked(client.rpc('sync_push', { expected_user_id:userId, expected_generation:generation,
        item_rows:rows.map(encodeItem), log_rows:[] }));
      return data.items.map(decodeItem);
    },
    async pushLogs(userId, rows, generation) {
      const data = await checked(client.rpc('sync_push', { expected_user_id:userId, expected_generation:generation,
        item_rows:[], log_rows:rows.map(wireLog) }));
      return data.logs;
    },
    async replaceDataset(userId, expected, token, items, logs) {
      return checked(client.rpc('sync_replace', { expected_user_id:userId, expected_generation:expected, replacement_generation:token,
        item_rows:items.map(encodeItem), log_rows:logs.map(wireLog) }));
    },
  };
}
