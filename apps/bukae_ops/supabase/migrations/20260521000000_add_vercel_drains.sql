create table if not exists public.vercel_analytics_events (
  id uuid primary key default gen_random_uuid(),
  schema text,
  vercel_project_id text not null,
  owner_id text,
  event_type text,
  event_name text,
  occurred_at timestamptz not null,
  origin text,
  path text,
  route text,
  referrer text,
  country text,
  region text,
  city text,
  device_type text,
  browser_name text,
  browser_version text,
  os_name text,
  session_id text,
  device_id text,
  vercel_environment text,
  vercel_url text,
  deployment_id text,
  app_project_id text,
  user_email text,
  action_id text,
  raw_payload jsonb not null,
  received_at timestamptz not null default now()
);

create index if not exists vercel_analytics_events_occurred_at_idx
  on public.vercel_analytics_events (occurred_at desc);

create index if not exists vercel_analytics_events_project_occurred_at_idx
  on public.vercel_analytics_events (vercel_project_id, occurred_at desc);

create index if not exists vercel_analytics_events_session_idx
  on public.vercel_analytics_events (session_id)
  where session_id is not null;

create index if not exists vercel_analytics_events_app_project_idx
  on public.vercel_analytics_events (app_project_id)
  where app_project_id is not null;

create table if not exists public.vercel_speed_metrics (
  id uuid primary key default gen_random_uuid(),
  schema text,
  vercel_project_id text not null,
  owner_id text,
  metric_type text not null,
  value double precision not null,
  occurred_at timestamptz not null,
  origin text,
  path text,
  route text,
  country text,
  region text,
  city text,
  device_type text,
  browser_name text,
  browser_version text,
  os_name text,
  session_id text,
  device_id text,
  vercel_environment text,
  vercel_url text,
  deployment_id text,
  app_project_id text,
  user_email text,
  action_id text,
  raw_payload jsonb not null,
  received_at timestamptz not null default now()
);

create index if not exists vercel_speed_metrics_occurred_at_idx
  on public.vercel_speed_metrics (occurred_at desc);

create index if not exists vercel_speed_metrics_project_occurred_at_idx
  on public.vercel_speed_metrics (vercel_project_id, occurred_at desc);

create index if not exists vercel_speed_metrics_path_idx
  on public.vercel_speed_metrics (path)
  where path is not null;

create index if not exists vercel_speed_metrics_app_project_idx
  on public.vercel_speed_metrics (app_project_id)
  where app_project_id is not null;
