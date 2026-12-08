-- Exercise Buddy — progress sync table.
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- Safe to re-run: everything below is idempotent.

create table if not exists public.progress_snapshots (
  share_code text primary key,
  payload jsonb not null,
  exported_at timestamptz not null default now()
);

alter table public.progress_snapshots enable row level security;

-- Personal app: the anon/publishable key ships in the client bundle, so
-- policies are open by design. The share code scopes which row both devices
-- touch — each couple effectively has their own row.

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'progress_snapshots' and policyname = 'allow anon select'
  ) then
    execute 'create policy "allow anon select" on public.progress_snapshots for select to anon using (true)';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'progress_snapshots' and policyname = 'allow anon insert'
  ) then
    execute 'create policy "allow anon insert" on public.progress_snapshots for insert to anon with check (true)';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'progress_snapshots' and policyname = 'allow anon update'
  ) then
    execute 'create policy "allow anon update" on public.progress_snapshots for update to anon using (true) with check (true)';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'progress_snapshots' and policyname = 'allow anon delete'
  ) then
    -- Only needed for cleanup of test rows; harmless otherwise.
    execute 'create policy "allow anon delete" on public.progress_snapshots for delete to anon using (true)';
  end if;
end
$$;
