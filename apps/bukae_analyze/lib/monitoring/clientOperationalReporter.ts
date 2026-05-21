'use client'

import { trackVercelEvent, type VercelCustomEventName } from '@/lib/analytics/vercelEvents'
import type { AppErrorContext } from '@/lib/errors/appError'
import {
  captureAppError,
  type SentryErrorKind,
  type SentryFlow,
} from '@/lib/monitoring/sentry'
import {
  resolveOperationalError,
  toOpsEventProperties,
  type OperationalErrorCategory,
  type OperationalErrorDiagnostic,
  type OperationalEventProperty,
} from '@/lib/monitoring/operationalError'
import { useAuthStore } from '@/store/useAuthStore'

type OperationalTags = Record<string, string | number | boolean | null | undefined>

export interface ReportOperationalErrorOptions {
  eventName: VercelCustomEventName
  appErrorContext: AppErrorContext
  projectId?: string | null
  feature: string
  checkPoint: string
  traceId?: string
  source?: string
  diagnostic?: OperationalErrorDiagnostic
  opsProperties?: Record<string, OperationalEventProperty>
  sentry?: {
    flow: SentryFlow
    operation: string
    errorKind?: SentryErrorKind
    tags?: OperationalTags
    context?: Record<string, unknown>
  }
}

function toSentryErrorKind(
  category: OperationalErrorCategory,
  status: number | null
): SentryErrorKind {
  switch (category) {
    case 'auth_error':
    case 'permission_error':
      return 'auth_error'
    case 'network_error':
      return 'network_error'
    case 'timeout_error':
      return 'api_error'
    case 'project_state_error':
    case 'missing_result':
      return 'validation_error'
    case 'server_error':
      return 'api_error'
    case 'unknown':
    default:
      return status ? 'api_error' : 'unexpected_error'
  }
}

function compactTags(tags: OperationalTags): OperationalTags {
  return Object.fromEntries(
    Object.entries(tags).filter(([, value]) => value !== null && value !== undefined)
  )
}

export function reportOperationalError(
  error: unknown,
  options: ReportOperationalErrorOptions
): OperationalErrorDiagnostic {
  const diagnostic = options.diagnostic ?? resolveOperationalError(error, options.appErrorContext)
  const userEmail = useAuthStore.getState().user?.email ?? null
  const pagePath = typeof window === 'undefined' ? null : window.location.pathname
  const baseProperties = {
    projectId: options.projectId,
    userEmail,
    page: pagePath,
    feature: options.feature,
    checkPoint: options.checkPoint,
    flow: options.feature,
    step: options.checkPoint,
    traceId: options.traceId,
    source: options.source,
    ...toOpsEventProperties(diagnostic),
    ...(options.opsProperties ?? {}),
  }

  if (options.sentry) {
    captureAppError(error, {
      flow: options.sentry.flow,
      operation: options.sentry.operation,
      errorKind: options.sentry.errorKind ?? toSentryErrorKind(
        diagnostic.errorCategory,
        diagnostic.status
      ),
      tags: compactTags({
        project_id: options.projectId,
        user_email: userEmail,
        page_path: pagePath,
        feature: options.feature,
        check_point: options.checkPoint,
        step: options.checkPoint,
        trace_id: options.traceId,
        error_category: diagnostic.errorCategory,
        app_error_kind: diagnostic.appErrorKind,
        app_error_context: diagnostic.appErrorContext,
        status: diagnostic.status,
        retryable: diagnostic.retryable,
        ...(options.sentry.tags ?? {}),
      }),
      context: {
        operational_error: diagnostic,
        project_id: options.projectId ?? null,
        user_email: userEmail,
        page_path: pagePath,
        feature: options.feature,
        check_point: options.checkPoint,
        step: options.checkPoint,
        trace_id: options.traceId ?? null,
        ...(options.sentry.context ?? {}),
      },
    })
  }

  trackVercelEvent(options.eventName, baseProperties)

  return diagnostic
}
