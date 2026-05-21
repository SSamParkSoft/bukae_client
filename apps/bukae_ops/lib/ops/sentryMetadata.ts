import type { SentryEventRow } from './types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function getString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function getNestedRecord(record: Record<string, unknown>, keys: string[]): Record<string, unknown> | null {
  let current: unknown = record

  for (const key of keys) {
    if (!isRecord(current)) return null
    current = current[key]
  }

  return isRecord(current) ? current : null
}

function getTagMap(error: Record<string, unknown> | null): Map<string, string> {
  const tags = Array.isArray(error?.tags) ? error.tags : []
  const map = new Map<string, string>()

  for (const tag of tags) {
    if (!Array.isArray(tag) || tag.length < 2) continue

    const key = getString(tag[0])
    const value = getString(tag[1])
    if (key && value) map.set(key, value)
  }

  return map
}

function getRequestPath(error: Record<string, unknown> | null): string | null {
  const tags = getTagMap(error)
  const taggedPath = tags.get('page_path') ?? tags.get('path')
  if (taggedPath) return taggedPath

  const request = getNestedRecord(error ?? {}, ['request'])
  const url = getString(request?.url)
  if (!url) return null

  try {
    return new URL(url).pathname
  } catch {
    return url
  }
}

export interface SentryCorrelationFields {
  projectId: string | null
  userEmail: string | null
  traceId: string | null
  actionId: string | null
  feature: string | null
  checkPoint: string | null
  path: string | null
}

export function getSentryCorrelationFields(metadata: Record<string, unknown>): SentryCorrelationFields {
  const error = getNestedRecord(metadata, ['data', 'error'])
  const event = getNestedRecord(metadata, ['data', 'event'])
  const source = error ?? event
  const tags = getTagMap(source)
  const appContext = getNestedRecord(source ?? {}, ['contexts', 'app'])

  const traceId = tags.get('trace_id')
    ?? getString(appContext?.trace_id)
    ?? getString(getNestedRecord(source ?? {}, ['_dsc'])?.trace_id)

  return {
    projectId: tags.get('project_id') ?? getString(appContext?.project_id),
    userEmail: tags.get('user_email') ?? getString(appContext?.user_email),
    traceId,
    actionId: tags.get('action_id') ?? getString(appContext?.action_id) ?? traceId,
    feature: tags.get('feature') ?? getString(appContext?.feature) ?? tags.get('flow') ?? null,
    checkPoint: tags.get('check_point') ?? getString(appContext?.check_point) ?? tags.get('step') ?? null,
    path: getRequestPath(source),
  }
}

export function getSentryRowCorrelationFields(row: SentryEventRow): SentryCorrelationFields {
  const metadataFields = getSentryCorrelationFields(row.metadata)

  return {
    projectId: row.project_id ?? metadataFields.projectId,
    userEmail: row.user_email ?? metadataFields.userEmail,
    traceId: row.trace_id ?? metadataFields.traceId,
    actionId: row.action_id ?? metadataFields.actionId,
    feature: row.feature ?? metadataFields.feature,
    checkPoint: row.check_point ?? metadataFields.checkPoint,
    path: row.path ?? metadataFields.path,
  }
}
