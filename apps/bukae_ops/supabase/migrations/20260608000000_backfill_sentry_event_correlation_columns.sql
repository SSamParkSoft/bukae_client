with sentry_tag_values as (
  select
    sentry_events.id,
    tag_item.item->>0 as key,
    tag_item.item->>1 as value
  from public.sentry_events
  cross join lateral jsonb_array_elements(
    case
      when jsonb_typeof(metadata #> '{data,error,tags}') = 'array'
        then metadata #> '{data,error,tags}'
      else '[]'::jsonb
    end
    ||
    case
      when jsonb_typeof(metadata #> '{data,event,tags}') = 'array'
        then metadata #> '{data,event,tags}'
      else '[]'::jsonb
    end
  ) tag_item(item)
),
sentry_tag_map as (
  select
    id,
    max(value) filter (where key = 'project_id') as project_id,
    max(value) filter (where key = 'user_email') as user_email,
    max(value) filter (where key = 'trace_id') as trace_id,
    max(value) filter (where key = 'action_id') as action_id,
    max(value) filter (where key in ('feature', 'flow')) as feature,
    max(value) filter (where key in ('check_point', 'step')) as check_point,
    max(value) filter (where key in ('page_path', 'path')) as path
  from sentry_tag_values
  where value is not null and value <> ''
  group by id
),
sentry_correlation as (
  select
    sentry_events.id,
    coalesce(
      sentry_tag_map.project_id,
      metadata #>> '{data,error,contexts,app,project_id}',
      metadata #>> '{data,event,contexts,app,project_id}'
    ) as project_id,
    coalesce(
      sentry_tag_map.user_email,
      metadata #>> '{data,error,contexts,app,user_email}',
      metadata #>> '{data,event,contexts,app,user_email}'
    ) as user_email,
    coalesce(
      sentry_tag_map.trace_id,
      metadata #>> '{data,error,contexts,app,trace_id}',
      metadata #>> '{data,event,contexts,app,trace_id}',
      metadata #>> '{data,error,_dsc,trace_id}',
      metadata #>> '{data,event,_dsc,trace_id}'
    ) as trace_id,
    coalesce(
      sentry_tag_map.action_id,
      metadata #>> '{data,error,contexts,app,action_id}',
      metadata #>> '{data,event,contexts,app,action_id}',
      sentry_tag_map.trace_id,
      metadata #>> '{data,error,contexts,app,trace_id}',
      metadata #>> '{data,event,contexts,app,trace_id}'
    ) as action_id,
    coalesce(
      sentry_tag_map.feature,
      metadata #>> '{data,error,contexts,app,feature}',
      metadata #>> '{data,event,contexts,app,feature}'
    ) as feature,
    coalesce(
      sentry_tag_map.check_point,
      metadata #>> '{data,error,contexts,app,check_point}',
      metadata #>> '{data,event,contexts,app,check_point}'
    ) as check_point,
    coalesce(
      sentry_tag_map.path,
      metadata #>> '{data,error,request,url}',
      metadata #>> '{data,event,request,url}'
    ) as path
  from public.sentry_events
  left join sentry_tag_map on sentry_tag_map.id = sentry_events.id
)
update public.sentry_events
set
  project_id = coalesce(nullif(public.sentry_events.project_id, 'unknown'), sentry_correlation.project_id),
  user_email = coalesce(nullif(public.sentry_events.user_email, 'unknown'), sentry_correlation.user_email),
  trace_id = coalesce(nullif(public.sentry_events.trace_id, 'unknown'), sentry_correlation.trace_id),
  action_id = coalesce(nullif(public.sentry_events.action_id, 'unknown'), sentry_correlation.action_id),
  feature = coalesce(nullif(public.sentry_events.feature, 'unknown'), sentry_correlation.feature),
  check_point = coalesce(nullif(public.sentry_events.check_point, 'unknown'), sentry_correlation.check_point),
  path = coalesce(nullif(public.sentry_events.path, 'unknown'), sentry_correlation.path)
from sentry_correlation
where public.sentry_events.id = sentry_correlation.id
  and (
    public.sentry_events.project_id is null
    or public.sentry_events.user_email is null
    or public.sentry_events.trace_id is null
    or public.sentry_events.action_id is null
    or public.sentry_events.feature is null
    or public.sentry_events.feature = 'unknown'
    or public.sentry_events.check_point is null
    or public.sentry_events.check_point = 'unknown'
    or public.sentry_events.path is null
  );
