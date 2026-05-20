import {
  resolveAppError,
  type AppErrorContext,
  type AppErrorKind,
  type ResolvedAppError,
} from '@/lib/errors/appError'

export type OperationalErrorCategory =
  | 'auth_error'
  | 'permission_error'
  | 'project_state_error'
  | 'server_error'
  | 'network_error'
  | 'timeout_error'
  | 'missing_result'
  | 'unknown'

export type OperationalEventProperty = string | number | boolean | null | undefined

export interface OperationalErrorDiagnostic {
  errorCategory: OperationalErrorCategory
  appErrorKind: AppErrorKind
  appErrorContext: AppErrorContext
  status: number | null
  retryable: boolean
  title: string
  userMessage: string
  errorName: string | null
}

function getErrorName(error: unknown): string | null {
  return error instanceof Error && error.name ? error.name : null
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message.toLowerCase() : ''
}

function isTimeoutError(error: unknown): boolean {
  const message = getErrorMessage(error)

  return (
    message.includes('timeout') ||
    message.includes('polling') && message.includes('초과') ||
    message.includes('시간') && message.includes('초과')
  )
}

function toOperationalErrorCategory(
  kind: AppErrorKind,
  error: unknown
): OperationalErrorCategory {
  if (kind === 'unknown' && isTimeoutError(error)) return 'timeout_error'

  switch (kind) {
    case 'auth_expired':
      return 'auth_error'
    case 'forbidden':
      return 'permission_error'
    case 'invalid_project_state':
      return 'project_state_error'
    case 'missing_result':
      return 'missing_result'
    case 'server_error':
      return 'server_error'
    case 'network_error':
      return 'network_error'
    case 'unknown':
    default:
      return 'unknown'
  }
}

function isRetryable(kind: AppErrorKind, status: number | null): boolean {
  if (kind === 'network_error' || kind === 'server_error') return true
  return typeof status === 'number' && status >= 500
}

export function createOperationalTraceId(prefix: string): string {
  const randomId = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

  return `${prefix}:${randomId}`
}

export function resolveOperationalError(
  error: unknown,
  context: AppErrorContext
): OperationalErrorDiagnostic {
  const resolved = resolveAppError(error, context)
  return createOperationalErrorDiagnostic(
    resolved,
    getErrorName(error),
    isTimeoutError(error)
  )
}

export function createOperationalErrorDiagnostic(
  resolved: ResolvedAppError,
  errorName: string | null = null,
  isTimeout = false
): OperationalErrorDiagnostic {
  return {
    errorCategory: isTimeout
      ? 'timeout_error'
      : toOperationalErrorCategory(resolved.kind, null),
    appErrorKind: resolved.kind,
    appErrorContext: resolved.context,
    status: resolved.status,
    retryable: isRetryable(resolved.kind, resolved.status) || isTimeout,
    title: resolved.title,
    userMessage: resolved.message,
    errorName,
  }
}

export function toOpsEventProperties(
  diagnostic: OperationalErrorDiagnostic
): Record<string, OperationalEventProperty> {
  return {
    errorCategory: diagnostic.errorCategory,
    appErrorKind: diagnostic.appErrorKind,
    appErrorContext: diagnostic.appErrorContext,
    status: diagnostic.status,
    retryable: diagnostic.retryable,
    userMessage: diagnostic.userMessage,
    errorName: diagnostic.errorName,
  }
}
