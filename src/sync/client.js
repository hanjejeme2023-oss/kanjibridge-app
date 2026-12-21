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
    async pushItems(userId, rows) {
      return (await checked(client.from('items').upsert(rows.map(r => ({ ...encodeItem(r), user_id: userId })),
        { onConflict: 'user_id,kind,item_id' }).select())).map(decodeItem);
    },
    async pushLogs(userId, rows) {
      // Do not upsert immutable live logs. Ignore duplicates, then apply monotonic tombstones.
      const data = rows.map(r => ({ ...wireLog(r), user_id: userId }));
      await checked(client.from('review_logs').upsert(data, { onConflict: 'user_id,log_id', ignoreDuplicates: true }));
      const accepted = [];
      // Keep UUID filters well below URL limits even when the body batch contains 500 rows.
      for (let i = 0; i < rows.length; i += 100) {
        const part = rows.slice(i,i+100), deleted = part.filter(r => r.deleted).map(r => r.log_id);
        if (deleted.length) await checked(client.from('review_logs').update({ deleted: true }).eq('user_id', userId).in('log_id', deleted));
        accepted.push(...await checked(client.from('review_logs').select('*').eq('user_id', userId).in('log_id', part.map(r => r.log_id))));
      }
      return accepted;
    },
  };
}
