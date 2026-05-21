update public.sentry_events
set
  project_id = coalesce(
    project_id,
    (
      select tag_pair.value
      from jsonb_array_elements(metadata #> '{data,error,tags}') tag_item(item)
      cross join lateral (
        select tag_item.item->>0 as key, tag_item.item->>1 as value
      ) tag_pair
      where tag_pair.key = 'project_id'
      limit 1
    ),
    metadata #>> '{data,error,contexts,app,project_id}'
  ),
  user_email = coalesce(
    user_email,
    (
      select tag_pair.value
      from jsonb_array_elements(metadata #> '{data,error,tags}') tag_item(item)
      cross join lateral (
        select tag_item.item->>0 as key, tag_item.item->>1 as value
      ) tag_pair
      where tag_pair.key = 'user_email'
      limit 1
    ),
    metadata #>> '{data,error,contexts,app,user_email}'
  ),
  trace_id = coalesce(
    trace_id,
    (
      select tag_pair.value
      from jsonb_array_elements(metadata #> '{data,error,tags}') tag_item(item)
      cross join lateral (
        select tag_item.item->>0 as key, tag_item.item->>1 as value
      ) tag_pair
      where tag_pair.key = 'trace_id'
      limit 1
    ),
    metadata #>> '{data,error,contexts,app,trace_id}',
    metadata #>> '{data,error,_dsc,trace_id}'
  ),
  action_id = coalesce(
    action_id,
    (
      select tag_pair.value
      from jsonb_array_elements(metadata #> '{data,error,tags}') tag_item(item)
      cross join lateral (
        select tag_item.item->>0 as key, tag_item.item->>1 as value
      ) tag_pair
      where tag_pair.key = 'action_id'
      limit 1
    ),
    metadata #>> '{data,error,contexts,app,action_id}',
    (
      select tag_pair.value
      from jsonb_array_elements(metadata #> '{data,error,tags}') tag_item(item)
      cross join lateral (
        select tag_item.item->>0 as key, tag_item.item->>1 as value
      ) tag_pair
      where tag_pair.key = 'trace_id'
      limit 1
    )
  ),
  feature = coalesce(
    feature,
    (
      select tag_pair.value
      from jsonb_array_elements(metadata #> '{data,error,tags}') tag_item(item)
      cross join lateral (
        select tag_item.item->>0 as key, tag_item.item->>1 as value
      ) tag_pair
      where tag_pair.key = 'feature'
      limit 1
    ),
    metadata #>> '{data,error,contexts,app,feature}'
  ),
  check_point = coalesce(
    check_point,
    (
      select tag_pair.value
      from jsonb_array_elements(metadata #> '{data,error,tags}') tag_item(item)
      cross join lateral (
        select tag_item.item->>0 as key, tag_item.item->>1 as value
      ) tag_pair
      where tag_pair.key = 'check_point'
      limit 1
    ),
    metadata #>> '{data,error,contexts,app,check_point}'
  ),
  path = coalesce(
    path,
    (
      select tag_pair.value
      from jsonb_array_elements(metadata #> '{data,error,tags}') tag_item(item)
      cross join lateral (
        select tag_item.item->>0 as key, tag_item.item->>1 as value
      ) tag_pair
      where tag_pair.key in ('page_path', 'path')
      limit 1
    )
  )
where metadata #> '{data,error,tags}' is not null;
