-- Stage 4 / D74, D77. Owner applies this file; agents never run it remotely.
begin;

create table public.members (
  user_id uuid primary key references auth.users on delete cascade,
  added_at timestamptz not null default now()
);
create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  known_langs text[] not null default '{ja,ko}',
  target_langs text[] not null default '{zh,vi}',
  created_at timestamptz not null default now()
);
create table public.items (
  user_id uuid not null references auth.users on delete cascade,
  kind text not null,
  item_id text not null,
  value jsonb not null,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, item_id)
);
create table public.review_logs (
  user_id uuid not null references auth.users on delete cascade,
  log_id uuid not null,
  card_key text not null,
  reviewed_at timestamptz not null,
  payload jsonb not null,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, log_id)
);
create index items_sync_cursor on public.items(user_id, updated_at);
create index review_logs_sync_cursor on public.review_logs(user_id, updated_at);
create index review_logs_card on public.review_logs(user_id, card_key);

-- One trigger both protects immutable review fields and stamps server time.
-- Inserts with deleted=true are valid: an offline undo may precede first push.
create function public.stage4_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  if TG_TABLE_NAME = 'review_logs' and TG_OP = 'UPDATE' then
    if (to_jsonb(new) - 'updated_at' - 'deleted') is distinct from
       (to_jsonb(old) - 'updated_at' - 'deleted') or new.deleted is not true then
      raise exception 'review logs are immutable; only tombstones are allowed'
        using errcode = '42501';
    end if;
  end if;
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
create trigger items_server_time before insert or update on public.items
  for each row execute function public.stage4_stamp();
create trigger review_logs_server_time before insert or update on public.review_logs
  for each row execute function public.stage4_stamp();

alter table public.members enable row level security;
alter table public.profiles enable row level security;
alter table public.items enable row level security;
alter table public.review_logs enable row level security;

revoke all on public.members, public.profiles, public.items, public.review_logs from anon, authenticated;
grant select on public.members to authenticated;
grant select, insert, update on public.profiles, public.items, public.review_logs to authenticated;

create policy members_own on public.members for select to authenticated
  using (user_id = (select auth.uid()));

-- Repeated explicitly so each table's policies can be audited independently.
create policy profiles_read on public.profiles for select to authenticated
  using (user_id = (select auth.uid()) and exists
    (select 1 from public.members where user_id = (select auth.uid())));
create policy profiles_insert on public.profiles for insert to authenticated
  with check (user_id = (select auth.uid()) and exists
    (select 1 from public.members where user_id = (select auth.uid())));
create policy profiles_update on public.profiles for update to authenticated
  using (user_id = (select auth.uid()) and exists
    (select 1 from public.members where user_id = (select auth.uid())))
  with check (user_id = (select auth.uid()) and exists
    (select 1 from public.members where user_id = (select auth.uid())));
create policy items_read on public.items for select to authenticated
  using (user_id = (select auth.uid()) and exists
    (select 1 from public.members where user_id = (select auth.uid())));
create policy items_insert on public.items for insert to authenticated
  with check (user_id = (select auth.uid()) and exists
    (select 1 from public.members where user_id = (select auth.uid())));
create policy items_update on public.items for update to authenticated
  using (user_id = (select auth.uid()) and exists
    (select 1 from public.members where user_id = (select auth.uid())))
  with check (user_id = (select auth.uid()) and exists
    (select 1 from public.members where user_id = (select auth.uid())));
create policy review_logs_read on public.review_logs for select to authenticated
  using (user_id = (select auth.uid()) and exists
    (select 1 from public.members where user_id = (select auth.uid())));
create policy review_logs_insert on public.review_logs for insert to authenticated
  with check (user_id = (select auth.uid()) and exists
    (select 1 from public.members where user_id = (select auth.uid())));
create policy review_logs_update on public.review_logs for update to authenticated
  using (user_id = (select auth.uid()) and exists
    (select 1 from public.members where user_id = (select auth.uid())))
  with check (user_id = (select auth.uid()) and exists
    (select 1 from public.members where user_id = (select auth.uid())));

commit;
