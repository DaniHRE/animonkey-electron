
create extension if not exists "uuid-ossp" with schema extensions;

create schema if not exists next_auth;
create schema if not exists private;

revoke all on schema next_auth from public, anon;
grant usage on schema next_auth to authenticated, service_role;
grant all on schema next_auth to postgres;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to postgres, service_role;

alter table next_auth.users enable row level security;
alter table next_auth.sessions enable row level security;
alter table next_auth.accounts enable row level security;
alter table next_auth.verification_tokens enable row level security;

revoke all on all tables in schema next_auth from public, anon, authenticated;
grant all on table next_auth.users, next_auth.sessions, next_auth.accounts,
  next_auth.verification_tokens to service_role;

create index if not exists accounts_user_id_idx on next_auth.accounts ("userId");
create index if not exists sessions_user_id_idx on next_auth.sessions ("userId");

create or replace function next_auth.uid()
returns pg_catalog.uuid
language sql
stable
set search_path = ''
as $function$
  select coalesce(
    nullif(pg_catalog.current_setting('request.jwt.claim.sub', true), ''),
    (
      nullif(pg_catalog.current_setting('request.jwt.claims', true), '')::pg_catalog.jsonb
      ->> 'sub'
    )
  )::pg_catalog.uuid
$function$;

revoke all on function next_auth.uid() from public, anon;
grant execute on function next_auth.uid() to authenticated, service_role, postgres;

create table if not exists public.users (
  id pg_catalog.uuid not null,
  name text,
  email text,
  image text,
  display_name text,
  show_activity boolean not null default false,
  created_at timestamp with time zone not null default pg_catalog.now(),
  constraint users_pkey primary key (id),
  constraint users_id_fkey foreign key (id)
    references next_auth.users (id) on delete cascade
);

alter table public.users
  add column if not exists display_name text,
  add column if not exists show_activity boolean not null default false,
  add column if not exists created_at timestamp with time zone not null default pg_catalog.now();

create table if not exists public.watch_later (
  user_id pg_catalog.uuid not null references public.users (id) on delete cascade,
  anime_id text not null,
  title jsonb not null,
  japanese_title text,
  image text,
  type text,
  total_episodes integer,
  genres text[],
  release_date text,
  added_at timestamp with time zone not null default pg_catalog.now(),
  updated_at timestamp with time zone not null default pg_catalog.now(),
  primary key (user_id, anime_id)
);

create index if not exists watch_later_user_added_idx
  on public.watch_later (user_id, added_at desc);

create table if not exists public.episode_progress (
  user_id pg_catalog.uuid not null references public.users (id) on delete cascade,
  anime_id text not null,
  episode_number integer not null,
  episode_id text not null,
  current_time_seconds real not null default 0,
  duration_seconds real not null default 0,
  percentage real not null default 0,
  completed boolean not null default false,
  updated_at timestamp with time zone not null default pg_catalog.now(),
  primary key (user_id, anime_id, episode_number)
);

create index if not exists episode_progress_user_updated_idx
  on public.episode_progress (user_id, updated_at desc);
create index if not exists episode_progress_anime_idx
  on public.episode_progress (user_id, anime_id);

create table if not exists public.anime_ratings (
  user_id pg_catalog.uuid not null references public.users (id) on delete cascade,
  anime_id text not null,
  score smallint not null check (score >= 0 and score <= 10),
  review text,
  updated_at timestamp with time zone not null default pg_catalog.now(),
  primary key (user_id, anime_id)
);

create index if not exists anime_ratings_user_updated_idx
  on public.anime_ratings (user_id, updated_at desc);

create table if not exists public.activity_feed (
  id pg_catalog.uuid primary key default pg_catalog.gen_random_uuid(),
  user_id pg_catalog.uuid not null references public.users (id) on delete cascade,
  type text not null check (
    type in ('started_watching', 'episode_completed', 'rated_anime')
  ),
  anime_id text not null,
  payload jsonb not null default '{}'::pg_catalog.jsonb,
  created_at timestamp with time zone not null default pg_catalog.now()
);

create index if not exists activity_feed_created_idx
  on public.activity_feed (created_at desc);
create index if not exists activity_feed_user_created_idx
  on public.activity_feed (user_id, created_at desc);

revoke all on table public.users, public.watch_later, public.episode_progress,
  public.anime_ratings, public.activity_feed from public, anon, authenticated;
grant all on table public.users, public.watch_later, public.episode_progress,
  public.anime_ratings, public.activity_feed to service_role;

grant select (id, name, image, show_activity) on public.users to authenticated;
grant update (display_name, show_activity) on public.users to authenticated;
grant select, insert, update, delete on public.watch_later,
  public.episode_progress, public.anime_ratings to authenticated;
grant select, delete on public.activity_feed to authenticated;

alter table public.users enable row level security;
alter table public.watch_later enable row level security;
alter table public.episode_progress enable row level security;
alter table public.anime_ratings enable row level security;
alter table public.activity_feed enable row level security;

drop policy if exists users_read_self on public.users;
create policy users_read_self on public.users
  for select to authenticated
  using ((select next_auth.uid()) = id);

drop policy if exists users_read_opted_in_profiles on public.users;
create policy users_read_opted_in_profiles on public.users
  for select to authenticated
  using (show_activity is true);

drop policy if exists users_update_self on public.users;
create policy users_update_self on public.users
  for update to authenticated
  using ((select next_auth.uid()) = id)
  with check ((select next_auth.uid()) = id);

drop policy if exists watch_later_read_self on public.watch_later;
create policy watch_later_read_self on public.watch_later
  for select to authenticated
  using ((select next_auth.uid()) = user_id);

drop policy if exists watch_later_insert_self on public.watch_later;
create policy watch_later_insert_self on public.watch_later
  for insert to authenticated
  with check ((select next_auth.uid()) = user_id);

drop policy if exists watch_later_update_self on public.watch_later;
create policy watch_later_update_self on public.watch_later
  for update to authenticated
  using ((select next_auth.uid()) = user_id)
  with check ((select next_auth.uid()) = user_id);

drop policy if exists watch_later_delete_self on public.watch_later;
create policy watch_later_delete_self on public.watch_later
  for delete to authenticated
  using ((select next_auth.uid()) = user_id);

drop policy if exists episode_progress_read_self on public.episode_progress;
create policy episode_progress_read_self on public.episode_progress
  for select to authenticated
  using ((select next_auth.uid()) = user_id);

drop policy if exists episode_progress_insert_self on public.episode_progress;
create policy episode_progress_insert_self on public.episode_progress
  for insert to authenticated
  with check ((select next_auth.uid()) = user_id);

drop policy if exists episode_progress_update_self on public.episode_progress;
create policy episode_progress_update_self on public.episode_progress
  for update to authenticated
  using ((select next_auth.uid()) = user_id)
  with check ((select next_auth.uid()) = user_id);

drop policy if exists episode_progress_delete_self on public.episode_progress;
create policy episode_progress_delete_self on public.episode_progress
  for delete to authenticated
  using ((select next_auth.uid()) = user_id);

drop policy if exists anime_ratings_read_self on public.anime_ratings;
create policy anime_ratings_read_self on public.anime_ratings
  for select to authenticated
  using ((select next_auth.uid()) = user_id);

drop policy if exists anime_ratings_insert_self on public.anime_ratings;
create policy anime_ratings_insert_self on public.anime_ratings
  for insert to authenticated
  with check ((select next_auth.uid()) = user_id);

drop policy if exists anime_ratings_update_self on public.anime_ratings;
create policy anime_ratings_update_self on public.anime_ratings
  for update to authenticated
  using ((select next_auth.uid()) = user_id)
  with check ((select next_auth.uid()) = user_id);

drop policy if exists anime_ratings_delete_self on public.anime_ratings;
create policy anime_ratings_delete_self on public.anime_ratings
  for delete to authenticated
  using ((select next_auth.uid()) = user_id);

drop policy if exists activity_feed_read_authenticated on public.activity_feed;
create policy activity_feed_read_authenticated on public.activity_feed
  for select to authenticated
  using ((select next_auth.uid()) is not null);

drop policy if exists activity_feed_delete_self on public.activity_feed;
create policy activity_feed_delete_self on public.activity_feed
  for delete to authenticated
  using ((select next_auth.uid()) = user_id);

create or replace function private.sync_public_user_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  insert into public.users (id, name, email, image)
  values (new.id, new.name, new.email, new.image)
  on conflict (id) do update
    set name = excluded.name,
        email = excluded.email,
        image = excluded.image;
  return new;
end;
$function$;

revoke all on function private.sync_public_user_profile() from public, anon, authenticated;
grant execute on function private.sync_public_user_profile() to service_role, postgres;

drop trigger if exists on_auth_user_created on next_auth.users;
create trigger on_auth_user_created
  after insert on next_auth.users
  for each row execute function private.sync_public_user_profile();

drop trigger if exists on_auth_user_profile_updated on next_auth.users;
create trigger on_auth_user_profile_updated
  after update of name, email, image on next_auth.users
  for each row execute function private.sync_public_user_profile();

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$function$;

revoke all on function private.touch_updated_at() from public, anon;
grant execute on function private.touch_updated_at() to authenticated, service_role, postgres;

drop trigger if exists watch_later_touch on public.watch_later;
create trigger watch_later_touch
  before update on public.watch_later
  for each row execute function private.touch_updated_at();

drop trigger if exists episode_progress_touch on public.episode_progress;
create trigger episode_progress_touch
  before update on public.episode_progress
  for each row execute function private.touch_updated_at();

drop trigger if exists anime_ratings_touch on public.anime_ratings;
create trigger anime_ratings_touch
  before update on public.anime_ratings
  for each row execute function private.touch_updated_at();

create or replace function private.emit_started_watching()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  share_activity boolean;
begin
  select show_activity into share_activity
    from public.users where id = new.user_id;
  if not coalesce(share_activity, false) then return new; end if;

  if not exists (
    select 1 from public.episode_progress
    where user_id = new.user_id
      and anime_id = new.anime_id
      and episode_number <> new.episode_number
  ) then
    insert into public.activity_feed (user_id, type, anime_id, payload)
    values (
      new.user_id, 'started_watching', new.anime_id,
      pg_catalog.jsonb_build_object('episode_number', new.episode_number)
    );
  end if;
  return new;
end;
$function$;

create or replace function private.emit_episode_completed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  share_activity boolean;
  was_completed boolean;
begin
  select show_activity into share_activity
    from public.users where id = new.user_id;
  if not coalesce(share_activity, false) then return new; end if;

  if new.completed then
    if tg_op = 'INSERT' then
      was_completed := false;
    else
      was_completed := old.completed;
    end if;

    if not was_completed then
      insert into public.activity_feed (user_id, type, anime_id, payload)
      values (
        new.user_id, 'episode_completed', new.anime_id,
        pg_catalog.jsonb_build_object('episode_number', new.episode_number)
      );
    end if;
  end if;
  return new;
end;
$function$;

create or replace function private.emit_rated_anime()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  share_activity boolean;
begin
  select show_activity into share_activity
    from public.users where id = new.user_id;
  if not coalesce(share_activity, false) then return new; end if;

  delete from public.activity_feed
   where user_id = new.user_id
     and anime_id = new.anime_id
     and type = 'rated_anime';

  insert into public.activity_feed (user_id, type, anime_id, payload)
  values (
    new.user_id, 'rated_anime', new.anime_id,
    pg_catalog.jsonb_build_object('score', new.score)
  );
  return new;
end;
$function$;

revoke all on function private.emit_started_watching() from public, anon, authenticated;
revoke all on function private.emit_episode_completed() from public, anon, authenticated;
revoke all on function private.emit_rated_anime() from public, anon, authenticated;
grant execute on function private.emit_started_watching() to service_role, postgres;
grant execute on function private.emit_episode_completed() to service_role, postgres;
grant execute on function private.emit_rated_anime() to service_role, postgres;

drop trigger if exists trg_emit_started_watching on public.episode_progress;
create trigger trg_emit_started_watching
  after insert on public.episode_progress
  for each row execute function private.emit_started_watching();

drop trigger if exists trg_emit_episode_completed on public.episode_progress;
create trigger trg_emit_episode_completed
  after insert or update on public.episode_progress
  for each row execute function private.emit_episode_completed();

drop trigger if exists trg_emit_rated_anime on public.anime_ratings;
create trigger trg_emit_rated_anime
  after insert or update on public.anime_ratings
  for each row execute function private.emit_rated_anime();

drop function if exists public.handle_new_user();
drop function if exists public.touch_updated_at();
drop function if exists public.emit_started_watching();
drop function if exists public.emit_episode_completed();
drop function if exists public.emit_rated_anime();

do $publication$
begin
  if not exists (
    select 1 from pg_catalog.pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'watch_later'
  ) then
    execute 'alter publication supabase_realtime add table public.watch_later';
  end if;
end;
$publication$;

notify pgrst, 'reload schema';
