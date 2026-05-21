alter table public.sentry_events
  add column if not exists project_id text,
  add column if not exists user_email text,
  add column if not exists trace_id text,
  add column if not exists action_id text,
  add column if not exists feature text,
  add column if not exists check_point text,
  add column if not exists path text;

create index if not exists sentry_events_project_id_idx
  on public.sentry_events (project_id)
  where project_id is not null;

create index if not exists sentry_events_trace_id_idx
  on public.sentry_events (trace_id)
  where trace_id is not null;

create index if not exists sentry_events_user_email_idx
  on public.sentry_events (user_email)
  where user_email is not null;
