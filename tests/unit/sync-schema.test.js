import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
const sql = readFileSync('supabase/migrations/202612210001_stage4_sync.sql', 'utf8');
it('all four tables enable RLS, clients cannot administer membership or delete rows', () => {
  for (const table of ['members', 'profiles', 'items', 'review_logs'])
    expect(sql).toContain(`alter table public.${table} enable row level security`);
  expect(sql).not.toMatch(/grant[^;]*delete/i);
  expect(sql).toContain('grant select on public.members to authenticated');
  expect(sql).not.toMatch(/grant[^;]*(insert|update)[^;]*on public.members/i);
});
it('review trigger excludes only server timestamp and tombstone, and forbids revival', () => {
  expect(sql).toContain("to_jsonb(new) - 'updated_at' - 'deleted'");
  expect(sql).toContain('new.deleted is not true');
  expect(sql).toContain('new.updated_at := clock_timestamp()');
  expect(sql).toContain('before insert or update on public.review_logs');
});
