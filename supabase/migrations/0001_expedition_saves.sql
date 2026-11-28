-- Run in the Supabase SQL editor once. All client access is scoped by auth.uid().
create table if not exists public.expedition_saves (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 name text not null check (char_length(name) between 1 and 60),
 game jsonb not null check (jsonb_typeof(game) = 'object' and game @> '{"version":1}'::jsonb and octet_length(game::text) <= 2000000),
 revision integer not null default 1 check (revision > 0),
 updated_at timestamptz not null default now()
);
create index if not exists expedition_saves_owner_updated on public.expedition_saves(owner_id,updated_at desc);
alter table public.expedition_saves enable row level security;
revoke all on public.expedition_saves from anon, authenticated;
grant select, insert, update, delete on public.expedition_saves to authenticated;
create policy "read own expeditions" on public.expedition_saves for select to authenticated using ((select auth.uid())=owner_id);
create policy "insert own expeditions" on public.expedition_saves for insert to authenticated with check ((select auth.uid())=owner_id and revision=1);
create policy "update own expeditions" on public.expedition_saves for update to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
create policy "delete own expeditions" on public.expedition_saves for delete to authenticated using ((select auth.uid())=owner_id);
create or replace function public.expedition_revision_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if new.id <> old.id or new.owner_id <> old.owner_id or new.revision <> old.revision + 1 then
  raise exception 'Invalid expedition revision';
 end if;
 new.updated_at=now();
 return new;
end $$;
create trigger expedition_revision_guard before update on public.expedition_saves for each row execute function public.expedition_revision_guard();
