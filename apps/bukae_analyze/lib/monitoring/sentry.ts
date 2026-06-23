import * as Sentry from '@sentry/nextjs'

export type SentryFlow =
  | 'auth'
  | 'oauth_callback'
  | 'intake'
  | 'planning'
  | 'planning_message'
  | 'planning_workspace'
  | 'analysis'
  | 'generation'
  | 'shooting_guide'
  | 'api_proxy'
  | 'unknown'

export type SentryErrorKind =
  | 'api_error'
  | 'auth_error'
  | 'network_error'
  | 'validation_error'
  | 'unexpected_error'

export type CaptureAppErrorOptions = {
  flow: SentryFlow
  operation: string
  errorKind?: SentryErrorKind
  level?: Sentry.SeverityLevel
  tags?: Record<string, string | number | boolean | null | undefined>
  context?: Record<string, unknown>
}

function getErrorRecord(error: unknown): Record<string, unknown> | null {
  return error && typeof error === 'object'
    ? error as Record<string, unknown>
    : null
}

function parseErrorBody(error: unknown): Record<string, unknown> | null {
  const body = getErrorRecord(error)?.body
  if (typeof body !== 'string' || !body.trim()) return null

  try {
    const parsed = JSON.parse(body) as unknown
    return parsed && typeof parsed === 'object'
      ? parsed as Record<string, unknown>
      : null
  } catch {
    return null
  }
}

function readString(record: Record<string, unknown> | null, key: string): string | undefined {
  const value = record?.[key]
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function getApiErrorContext(error: unknown): Record<string, unknown> {
  const record = getErrorRecord(error)
  const body = parseErrorBody(error)
  const status = getErrorStatus(error)
  const errorCode =
    readString(body, 'errorCode') ??
    readString(body, 'code') ??
    readString(record, 'errorCode')
  const traceId =
    readString(body, 'traceId') ??
    readString(body, 'trace_id') ??
    readString(record, 'traceId')

  return {
    status,
    label: readString(record, 'label'),
    errorCode,
    traceId,
    responseMessage:
      readString(body, 'message') ??
      readString(body, 'error') ??
      readString(record, 'message'),
  }
}

export function getErrorStatus(error: unknown): number | undefined {
  const record = getErrorRecord(error)
  const status = record?.status

  return typeof status === 'number' ? status : undefined
}

export function classifyApiError(error: unknown): SentryErrorKind {
  const status = getErrorStatus(error)
  if (status) return status === 401 || status === 403 ? 'auth_error' : 'api_error'
  if (error instanceof TypeError) return 'network_error'

  const name = getErrorRecord(error)?.name
  if (typeof name === 'string' && name.toLowerCase().includes('zod')) {
    return 'validation_error'
  }

  return 'unexpected_error'
}

export function captureAppError(
  error: unknown,
  {
    flow,
    operation,
    errorKind = 'unexpected_error',
    level = 'error',
    tags,
    context,
  }: CaptureAppErrorOptions,
) {
  Sentry.withScope((scope) => {
    scope.setLevel(level)
    scope.setTag('flow', flow)
    scope.setTag('operation', operation)
    scope.setTag('error_kind', errorKind)

    const apiErrorContext = getApiErrorContext(error)
    if (apiErrorContext.status) scope.setTag('http_status', String(apiErrorContext.status))
    if (apiErrorContext.errorCode) scope.setTag('error_code', String(apiErrorContext.errorCode))
    if (apiErrorContext.traceId) scope.setTag('trace_id', String(apiErrorContext.traceId))
    if (apiErrorContext.label) scope.setTag('service_label', String(apiErrorContext.label))

    Object.entries(tags ?? {}).forEach(([key, value]) => {
      if (value === null || value === undefined) return
      scope.setTag(key, String(value))
    })

    scope.setContext('api_error', apiErrorContext)

    if (context) {
      scope.setContext('app', context)
    }

    Sentry.captureException(error)
  })
}
