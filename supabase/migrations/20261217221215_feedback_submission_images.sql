alter table public.feedback_submissions
  add column attachment_base64 text,
  add column attachment_content_type text,
  add column attachment_size_bytes integer,
  add constraint feedback_submission_attachment_consistency check (
    (attachment_base64 is null and attachment_content_type is null and attachment_size_bytes is null)
    or
    (attachment_base64 is not null
      and attachment_content_type in ('image/jpeg', 'image/png', 'image/webp')
      and attachment_size_bytes between 1 and 524288
      and char_length(attachment_base64) <= 699052)
  );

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

  select pg_catalog.count(*)::integer
    into v_recent_submissions
    from public.feedback_submissions
    where user_id = p_user_id
      and created_at >= pg_catalog.now() - interval '24 hours';

  if v_recent_submissions >= 3 then
    raise exception 'too_many_feedback_submissions'
      using errcode = 'P0001';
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

revoke all on function public.desktop_submit_feedback_with_attachment(
  uuid, text, text, text, text, text, text, text, integer
) from public, anon, authenticated;
grant execute on function public.desktop_submit_feedback_with_attachment(
  uuid, text, text, text, text, text, text, text, integer
) to service_role;

comment on column public.feedback_submissions.attachment_base64 is
  'One private, submitter-provided image capped at 512 KiB; retained with its feedback row.';
