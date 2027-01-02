-- Creative Study: User Workspace Schema with Strict Row-Level Security (RLS)
-- 100% Free product: no subscription/billing/plan columns.

create table if not exists public.creative_study_workspaces (
  user_id uuid primary key references auth.users (id) on delete cascade,
  schema_version integer not null default 2
    check (schema_version between 1 and 10),
  state jsonb not null default '{}'::jsonb
    check (jsonb_typeof(state) = 'object' and octet_length(state::text) <= 2097152),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

comment on table public.creative_study_workspaces is
  'Stores per-user Creative Study workspace state with strict owner-only RLS.';

create or replace function public.creative_study_set_timestamps()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at = timezone('utc', now());
  else
    new.created_at = old.created_at;
  end if;
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists trg_creative_study_workspaces_updated_at
  on public.creative_study_workspaces;

create trigger trg_creative_study_workspaces_updated_at
  before insert or update on public.creative_study_workspaces
  for each row
  execute function public.creative_study_set_timestamps();

alter table public.creative_study_workspaces enable row level security;
alter table public.creative_study_workspaces force row level security;

drop policy if exists "Users can read own study workspace"
  on public.creative_study_workspaces;
create policy "Users can read own study workspace"
  on public.creative_study_workspaces
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own study workspace"
  on public.creative_study_workspaces;
create policy "Users can insert own study workspace"
  on public.creative_study_workspaces
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own study workspace"
  on public.creative_study_workspaces;
create policy "Users can update own study workspace"
  on public.creative_study_workspaces
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own study workspace"
  on public.creative_study_workspaces;
create policy "Users can delete own study workspace"
  on public.creative_study_workspaces
  for delete
  to authenticated
  using (auth.uid() = user_id);

revoke all on table public.creative_study_workspaces from public, anon;
grant select, insert (user_id, schema_version, state), update (user_id, schema_version, state), delete
  on table public.creative_study_workspaces to authenticated;
