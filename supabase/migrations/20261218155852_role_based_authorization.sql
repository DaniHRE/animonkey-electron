-- Roles are bound to immutable account IDs and assigned only by trusted
-- database operators. Feature code must explicitly authorize each role.
create table private.user_roles (
  user_id uuid not null
    references next_auth.users (id) on delete cascade,
  role text not null
    check (role in ('admin')),
  granted_at timestamptz not null default pg_catalog.now(),
  primary key (user_id, role)
);

alter table private.user_roles enable row level security;
revoke all on table private.user_roles
  from public, anon, authenticated, service_role;
grant select on table private.user_roles to service_role;

comment on table private.user_roles is
  'Server-managed account roles. Every privileged action must authorize roles explicitly.';

insert into private.user_roles (user_id, role, granted_at)
select user_id, 'admin', created_at
from private.feedback_admins
on conflict (user_id, role) do nothing;

create or replace function public.desktop_submit_feedback(
  p_user_id uuid,
  p_type text,
  p_area text,
  p_title text,
  p_description text,
  p_consent_version text
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_submission_id uuid;
  v_recent_submissions integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 0)
  );

  if not exists (
    select 1
    from private.user_roles
    where user_id = p_user_id
      and role = 'admin'
  ) then
    select pg_catalog.count(*)::integer
      into v_recent_submissions
      from public.feedback_submissions
      where user_id = p_user_id
        and created_at >= pg_catalog.now() - interval '24 hours';

    if v_recent_submissions >= 5 then
      raise exception 'too_many_feedback_submissions'
        using errcode = 'P0001';
    end if;
  end if;

  insert into public.feedback_submissions (
    user_id,
    feedback_type,
    functional_area,
    title,
    description,
    consent_version
  )
  values (
    p_user_id,
    p_type,
    p_area,
    p_title,
    p_description,
    p_consent_version
  )
  returning id into v_submission_id;

  return v_submission_id;
end;
$$;

create or replace function public.desktop_submit_feedback_with_attachment(
  p_user_id uuid,
  p_type text,
  p_area text,
  p_title text,
  p_description text,
  p_consent_version text,
  p_attachment_base64 text,
  p_attachment_content_type text,
  p_attachment_size_bytes integer
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_submission_id uuid;
  v_recent_submissions integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 0)
  );

  if not exists (
    select 1
    from private.user_roles
    where user_id = p_user_id
      and role = 'admin'
  ) then
    select pg_catalog.count(*)::integer
      into v_recent_submissions
      from public.feedback_submissions
      where user_id = p_user_id
        and created_at >= pg_catalog.now() - interval '24 hours';

    if v_recent_submissions >= 5 then
      raise exception 'too_many_feedback_submissions'
        using errcode = 'P0001';
    end if;
  end if;

  insert into public.feedback_submissions (
    user_id,
    feedback_type,
    functional_area,
    title,
    description,
    consent_version,
    attachment_base64,
    attachment_content_type,
    attachment_size_bytes
  )
  values (
    p_user_id,
    p_type,
    p_area,
    p_title,
    p_description,
    p_consent_version,
    p_attachment_base64,
    p_attachment_content_type,
    p_attachment_size_bytes
  )
  returning id into v_submission_id;

  return v_submission_id;
end;
$$;

drop table private.feedback_admins;
