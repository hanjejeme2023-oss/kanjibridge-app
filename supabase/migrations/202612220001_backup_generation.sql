-- Owner applies to dev, verifies, then prod. Agents do not apply this migration.
-- Serialize every write/replace on one per-user row. The current app keeps its
-- direct table writes until that user's first full replacement, so there is no
-- period in which it cannot push. After it, direct writes are refused (D103):
-- checking an epoch only in JavaScript cannot fence an in-flight push.
begin;
create table public.sync_datasets (
  user_id uuid primary key references auth.users on delete cascade,
  generation uuid not null default '00000000-0000-0000-0000-000000000000'::uuid
);
alter table public.sync_datasets enable row level security;
revoke all on public.sync_datasets from anon, authenticated;
grant select on public.sync_datasets to authenticated;
create policy sync_datasets_read on public.sync_datasets for select to authenticated
  using (user_id = (select auth.uid()) and exists
    (select 1 from public.members where user_id = (select auth.uid())));

-- Private helper: authorization and row lock last until the caller transaction ends.
create function public.backup_lock_dataset(expected_user_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare g uuid; u uuid := auth.uid();
begin
  if u is null or u is distinct from expected_user_id or not exists(select 1 from public.members where user_id = u) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  insert into public.sync_datasets(user_id) values(u) on conflict do nothing;
  select generation into g from public.sync_datasets where user_id = u for update;
  return g;
end;
$$;
revoke all on function public.backup_lock_dataset(uuid) from public, anon, authenticated;

create function public.sync_generation(expected_user_id uuid) returns uuid
language sql security definer set search_path = '' as $$
  select public.backup_lock_dataset(expected_user_id);
$$;

create function public.sync_push(expected_user_id uuid, expected_generation uuid, item_rows jsonb, log_rows jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare g uuid; u uuid := auth.uid(); result_items jsonb; result_logs jsonb;
begin
  g := public.backup_lock_dataset(expected_user_id);
  if g is distinct from expected_generation then
    raise exception 'dataset changed' using errcode = '40001';
  end if;
  if jsonb_typeof(item_rows) is distinct from 'array' or jsonb_typeof(log_rows) is distinct from 'array'
     or jsonb_array_length(item_rows) > 500 or jsonb_array_length(log_rows) > 500 then
    raise exception 'invalid batch';
  end if;
  insert into public.items(user_id,kind,item_id,value,deleted)
    select u,r.kind,r.item_id,r.value,r.deleted
    from jsonb_to_recordset(item_rows) as r(kind text,item_id text,value jsonb,deleted boolean)
    on conflict(user_id,kind,item_id) do update set value=excluded.value,deleted=excluded.deleted;
  -- Existing UUIDs stay immutable; only a monotonic tombstone may update them.
  insert into public.review_logs(user_id,log_id,card_key,reviewed_at,payload,deleted)
    select u,r.log_id,r.card_key,r.reviewed_at,r.payload,r.deleted
    from jsonb_to_recordset(log_rows) as r(log_id uuid,card_key text,reviewed_at timestamptz,payload jsonb,deleted boolean)
    on conflict do nothing;
  update public.review_logs l set deleted=true
    from jsonb_to_recordset(log_rows) as r(log_id uuid,deleted boolean)
    where l.user_id=u and l.log_id=r.log_id and r.deleted and not l.deleted;
  select coalesce(jsonb_agg(to_jsonb(i)), '[]'::jsonb) into result_items from public.items i
    where i.user_id=u and exists(select 1 from jsonb_to_recordset(item_rows) as r(kind text,item_id text)
      where r.kind=i.kind and r.item_id=i.item_id);
  select coalesce(jsonb_agg(to_jsonb(l)), '[]'::jsonb) into result_logs from public.review_logs l
    where l.user_id=u and exists(select 1 from jsonb_to_recordset(log_rows) as r(log_id uuid) where r.log_id=l.log_id);
  return jsonb_build_object('items',result_items,'logs',result_logs);
end;
$$;

-- A single transaction publishes the complete replacement and its generation.
-- The client supplies a random operation UUID, making a lost acknowledgement retry safe.
create function public.sync_replace(expected_user_id uuid, expected_generation uuid, replacement_generation uuid, item_rows jsonb, log_rows jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare g uuid; u uuid := auth.uid();
begin
  g := public.backup_lock_dataset(expected_user_id);
  if replacement_generation is null then raise exception 'invalid generation'; end if;
  if g = replacement_generation then return g; end if;
  if g is distinct from expected_generation then
    raise exception 'dataset changed' using errcode = '40001';
  end if;
  if jsonb_typeof(item_rows) is distinct from 'array' or jsonb_typeof(log_rows) is distinct from 'array' then
    raise exception 'invalid dataset';
  end if;
  delete from public.items where user_id=u;
  delete from public.review_logs where user_id=u;
  insert into public.items(user_id,kind,item_id,value,deleted)
    select u,r.kind,r.item_id,r.value,r.deleted
    from jsonb_to_recordset(item_rows) as r(kind text,item_id text,value jsonb,deleted boolean);
  insert into public.review_logs(user_id,log_id,card_key,reviewed_at,payload,deleted)
    select u,r.log_id,r.card_key,r.reviewed_at,r.payload,r.deleted
    from jsonb_to_recordset(log_rows) as r(log_id uuid,card_key text,reviewed_at timestamptz,payload jsonb,deleted boolean);
  update public.sync_datasets set generation=replacement_generation where user_id=u;
  return replacement_generation;
end;
$$;
revoke all on function public.sync_generation(uuid) from public, anon;
revoke all on function public.sync_push(uuid,uuid,jsonb,jsonb) from public, anon;
revoke all on function public.sync_replace(uuid,uuid,uuid,jsonb,jsonb) from public, anon;
grant execute on function public.sync_generation(uuid) to authenticated;
grant execute on function public.sync_push(uuid,uuid,jsonb,jsonb) to authenticated;
grant execute on function public.sync_replace(uuid,uuid,uuid,jsonb,jsonb) to authenticated;

-- Old code cannot bypass the generation guard through PostgREST table writes.
-- FOR SHARE and the FOR UPDATE above serialize a direct write with a replacement:
-- the write commits first (and is replaced), or waits and is then refused.
create function public.backup_guard_direct() returns void
language plpgsql security definer set search_path = '' as $$
declare g uuid; u uuid := auth.uid();
begin
  -- Anyone else is left to the row level security of the table itself.
  if u is null or not exists(select 1 from public.members where user_id = u) then return; end if;
  insert into public.sync_datasets(user_id) values(u) on conflict do nothing;
  select generation into g from public.sync_datasets where user_id = u for share;
  if g <> '00000000-0000-0000-0000-000000000000'::uuid then
    raise exception 'dataset changed; reload the app' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.backup_guard_direct() from public, anon;
grant execute on function public.backup_guard_direct() to authenticated;

-- Invoker rights: current_user is "authenticated" only for direct API writes,
-- never inside the security definer RPCs above.
create function public.backup_direct_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' then perform public.backup_guard_direct(); end if;
  return null;
end;
$$;
-- Statement level: the dataset lock is taken before any row lock, so no deadlock.
create trigger items_direct_write before insert or update on public.items
  for each statement execute function public.backup_direct_write();
create trigger review_logs_direct_write before insert or update on public.review_logs
  for each statement execute function public.backup_direct_write();
commit;
