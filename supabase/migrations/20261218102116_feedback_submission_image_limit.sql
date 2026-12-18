alter table public.feedback_submissions
  drop constraint feedback_submission_attachment_consistency;

alter table public.feedback_submissions
  add constraint feedback_submission_attachment_consistency check (
    (attachment_base64 is null and attachment_content_type is null and attachment_size_bytes is null)
    or
    (attachment_base64 is not null
      and attachment_content_type in ('image/jpeg', 'image/png', 'image/webp')
      and attachment_size_bytes between 1 and 2097152
      and char_length(attachment_base64) <= 2796204)
  );

comment on column public.feedback_submissions.attachment_base64 is
  'One private, submitter-provided image capped at 2 MiB; retained with its feedback row.';
