-- Prerequisite for deploying the recorded migrations to a brand-new Supabase project.
-- Run once as postgres, before applying any file in supabase/migrations/.
-- This is bootstrap SQL, not a migration; it does not create a migration-ledger entry.
-- The guard refuses existing next_auth/private schemas or Animonkey account/activity tables.

begin;

do $bootstrap_guard$
begin
  if current_user <> 'postgres' then
    raise exception 'Run this bootstrap as postgres.';
  end if;

  if to_regnamespace('extensions') is null then
    raise exception 'The Supabase extensions schema is missing.';
  end if;

  if to_regnamespace('next_auth') is not null then
    raise exception 'The next_auth schema already exists; refusing to modify this project.';
  end if;

  if to_regnamespace('private') is not null then
    raise exception 'The private schema already exists; review this project before bootstrapping.';
  end if;

  if exists (
    select 1
    from unnest(array[
      'public.users',
      'public.watch_later',
      'public.episode_progress',
      'public.anime_ratings',
      'public.activity_feed'
    ]) as existing(relation_name)
    where to_regclass(existing.relation_name) is not null
  ) then
    raise exception 'An Animonkey account or activity table already exists; refusing to bootstrap.';
  end if;

  if exists (
    select 1
    from unnest(array['anon', 'authenticated', 'service_role', 'postgres']) as roles_to_check(role_name)
    where not exists (select 1 from pg_roles where rolname = roles_to_check.role_name)
  ) then
    raise exception 'One or more required Supabase roles are missing.';
  end if;

  if exists (
    select 1
    from pg_extension e
    join pg_namespace n on n.oid = e.extnamespace
    where e.extname = 'uuid-ossp'
      and n.nspname <> 'extensions'
  ) then
    raise exception 'The uuid-ossp extension is installed outside the extensions schema.';
  end if;
end;
$bootstrap_guard$;

create extension if not exists "uuid-ossp" with schema extensions;

create schema next_auth authorization postgres;
revoke all on schema next_auth from public, anon;
grant usage on schema next_auth to authenticated, service_role;
grant all on schema next_auth to postgres;

create table next_auth.users (
  id uuid not null default extensions.uuid_generate_v4(),
  name text,
  email text,
  "emailVerified" timestamp with time zone,
  image text,
  password_hash text,
  constraint users_pkey primary key (id),
  constraint email_unique unique (email)
);

create table next_auth.accounts (
  id uuid not null default extensions.uuid_generate_v4(),
  type text not null,
  provider text not null,
  "providerAccountId" text not null,
  refresh_token text,
  access_token text,
  expires_at bigint,
  token_type text,
  scope text,
  id_token text,
  session_state text,
  oauth_token_secret text,
  oauth_token text,
  "userId" uuid,
  constraint accounts_pkey primary key (id),
  constraint "accounts_userId_fkey"
    foreign key ("userId") references next_auth.users (id) on delete cascade,
  constraint provider_unique unique (provider, "providerAccountId")
);

create index accounts_user_id_idx on next_auth.accounts ("userId");

create table next_auth.sessions (
  id uuid not null default extensions.uuid_generate_v4(),
  expires timestamp with time zone not null,
  "sessionToken" text not null,
  "userId" uuid,
  constraint sessions_pkey primary key (id),
  constraint "sessions_userId_fkey"
    foreign key ("userId") references next_auth.users (id) on delete cascade,
  constraint "sessionToken_unique" unique ("sessionToken")
);

create index sessions_user_id_idx on next_auth.sessions ("userId");

create table next_auth.verification_tokens (
  identifier text,
  token text not null,
  expires timestamp with time zone not null,
  constraint verification_tokens_pkey primary key (token),
  constraint token_identifier_unique unique (token, identifier)
);

alter table next_auth.users enable row level security;
alter table next_auth.accounts enable row level security;
alter table next_auth.sessions enable row level security;
alter table next_auth.verification_tokens enable row level security;

revoke all on table next_auth.users, next_auth.accounts, next_auth.sessions,
  next_auth.verification_tokens from public, anon, authenticated;
grant all privileges on table next_auth.users, next_auth.accounts, next_auth.sessions,
  next_auth.verification_tokens to service_role;

commit;
