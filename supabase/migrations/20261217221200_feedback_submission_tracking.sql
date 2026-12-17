alter table public.feedback_submissions
  add column status text not null default 'submitted'
    check (status in ('submitted', 'read', 'in_progress')),
  add column updated_at timestamptz not null default now();

grant update (title, description, updated_at)
  on table public.feedback_submissions to service_role;

comment on column public.feedback_submissions.status is
  'Maintainer-managed progress: submitted, read, or in_progress.';
comment on column public.feedback_submissions.updated_at is
  'Last time the submitter-edited content changed.';
