import { ZodError } from 'zod'

export type AppErrorKind =
  | 'auth_expired'
  | 'forbidden'
  | 'beta_trial_exhausted'
  | 'pro_subscription_required'
  | 'plan_access_pending'
  | 'plan_operation_conflict'
  | 'invalid_project_state'
  | 'project_expired'
  | 'missing_result'
  | 'result_not_found'
  | 'invalid_response'
  | 'server_error'
  | 'network_error'
  | 'unknown'

export type AppErrorContext =
  | 'analysis_bootstrap'
  | 'analysis_polling'
  | 'benchmark_url_submit'
  | 'generation_bootstrap'
  | 'generation_polling'
  | 'mobile_url_share'
  | 'oauth_finalize'
  | 'unknown'

export interface ResolvedAppError {
  kind: AppErrorKind
  context: AppErrorContext
  status: number | null
  title: string
  message: string
}

type AppErrorCopy = Pick<ResolvedAppError, 'kind' | 'title' | 'message'>

const DEFAULT_ERROR_COPY_BY_KIND: Record<AppErrorKind, Omit<AppErrorCopy, 'kind'>> = {
  auth_expired: {
    title: '로그인이 만료되었습니다',
    message: '다시 로그인한 뒤 진행 중이던 작업을 이어가 주세요.',
  },
  forbidden: {
    title: '이 결과에 접근할 수 없어요',
    message: '이 작업을 확인할 권한이 없어요. 목록에서 다른 작업을 선택해 주세요.',
  },
  beta_trial_exhausted: {
    title: 'Beta 체험을 모두 사용했어요',
    message: '계속 이용하려면 Pro 요금제를 시작해 주세요.',
  },
  pro_subscription_required: {
    title: 'Pro 구독이 필요한 기능이에요',
    message: '이 기능은 Pro 구독으로 이용할 수 있어요. 요금제와 제공 기능을 확인해 보세요.',
  },
  plan_access_pending: {
    title: '요금제 상태를 확인하고 있어요',
    message: '요금제 상태가 확인되면 다시 이용할 수 있어요. 잠시 후 확인해 주세요.',
  },
  plan_operation_conflict: {
    title: '요청 상태를 확인해 주세요',
    message: '같은 요청을 바로 다시 보내기 전에 목록에서 작업 상태를 확인해 주세요.',
  },
  invalid_project_state: {
    title: '현재 프로젝트 상태로는 진행할 수 없습니다',
    message: '분석이 만료되었거나 이전 단계 정보가 부족합니다. 새로운 프로젝트로 다시 시작해주세요.',
  },
  project_expired: {
    title: '보관 기간이 지난 결과예요',
    message: '보관 기간이 만료되어 이 결과를 확인할 수 없어요.',
  },
  missing_result: {
    title: '결과를 표시하지 못했어요',
    message: '화면에 표시할 결과 데이터가 없어요. 목록에서 다른 작업을 확인해 주세요.',
  },
  result_not_found: {
    title: '결과를 찾을 수 없어요',
    message: '요청한 결과를 찾을 수 없어요. 목록에서 작업을 확인해 주세요.',
  },
  invalid_response: {
    title: '결과를 표시하지 못했어요',
    message: '결과가 필요한 형식을 갖추지 못했어요. 목록에서 다른 작업을 확인해 주세요.',
  },
  server_error: {
    title: '결과를 가져오지 못했어요',
    message: '일시적인 문제가 발생했어요. 잠시 후 다시 시도해 주세요.',
  },
  network_error: {
    title: '결과를 가져오지 못했어요',
    message: '연결 상태를 확인한 뒤 다시 시도해 주세요.',
  },
  unknown: {
    title: '작업을 완료하지 못했어요',
    message: '요청을 처리하는 중 문제가 발생했어요. 목록에서 작업 상태를 확인해 주세요.',
  },
}

const BAD_REQUEST_ERROR_COPY_BY_CONTEXT: Partial<Record<AppErrorContext, AppErrorCopy>> = {
  // 400 사례를 발견하면 context를 추가해 사용자 복구 방향을 좁힌다.
  analysis_bootstrap: {
    kind: 'invalid_project_state',
    title: '분석 결과를 불러올 수 없습니다',
    message: '분석 요청 정보가 만료되었거나 현재 프로젝트와 맞지 않습니다. 새로운 프로젝트로 다시 시작해주세요.',
  },
  generation_bootstrap: {
    kind: 'invalid_project_state',
    title: '촬영가이드를 불러올 수 없습니다',
    message: '생성 요청 정보가 만료되었거나 현재 프로젝트와 맞지 않습니다. 새로운 프로젝트로 다시 시작해주세요.',
  },
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : ''
}

function getErrorStatus(error: unknown): number | null {
  if (isRecord(error) && typeof error.status === 'number') {
    return error.status
  }

  const message = getErrorMessage(error)
  const statusMatch =
    message.match(/\((?:HTTP\s*)?(\d{3})\)/i) ??
    message.match(/HTTP\s+(\d{3})/i) ??
    message.match(/"status"\s*:\s*(\d{3})/)

  if (!statusMatch?.[1]) return null

  const status = Number(statusMatch[1])
  return Number.isInteger(status) ? status : null
}

function getErrorBody(error: unknown): string {
  if (isRecord(error) && typeof error.body === 'string') {
    return error.body
  }

  return getErrorMessage(error)
}

function getPlanErrorKind(error: unknown): AppErrorKind | null {
  const body = getErrorBody(error)
  if (body.includes('PLAN001') || body.includes('BETA_TRIAL_EXHAUSTED')) return 'beta_trial_exhausted'
  if (body.includes('PLAN002') || body.includes('PRO_SUBSCRIPTION_REQUIRED')) return 'pro_subscription_required'
  if (body.includes('PLAN003') || body.includes('PLAN_ACCESS_PENDING')) return 'plan_access_pending'
  if (body.includes('PLAN004') || body.includes('PLAN_OPERATION_CONFLICT')) return 'plan_operation_conflict'
  return null
}

function isProjectExpiredError(error: unknown, status: number | null): boolean {
  return status === 410 || getErrorBody(error).includes('PROJECT_EXPIRED')
}

function isNetworkError(error: unknown): boolean {
  const message = getErrorMessage(error).toLowerCase()

  return (
    message.includes('failed to fetch') ||
    message.includes('load failed') ||
    message.includes('network') ||
    message.includes('fetch failed')
  )
}

function createResolvedAppError(
  kind: AppErrorKind,
  context: AppErrorContext,
  status: number | null,
  copy: Omit<AppErrorCopy, 'kind'> = DEFAULT_ERROR_COPY_BY_KIND[kind]
): ResolvedAppError {
  return {
    kind,
    context,
    status,
    title: copy.title,
    message: copy.message,
  }
}

function resolveBadRequestError(
  context: AppErrorContext,
  status: number
): ResolvedAppError {
  const contextCopy = BAD_REQUEST_ERROR_COPY_BY_CONTEXT[context]

  if (contextCopy) {
    return createResolvedAppError(
      contextCopy.kind,
      context,
      status,
      contextCopy
    )
  }

  return createResolvedAppError('invalid_project_state', context, status)
}

export function resolveAppError(
  error: unknown,
  context: AppErrorContext = 'unknown'
): ResolvedAppError {
  // A successful HTTP response with invalid data cannot be repaired by a GET retry.
  // Check before legacy message parsing: validation messages may contain numbers.
  if (error instanceof ZodError || error instanceof SyntaxError) {
    return createResolvedAppError('invalid_response', context, null)
  }
  const status = getErrorStatus(error)
  const planErrorKind = getPlanErrorKind(error)

  if (planErrorKind) {
    return createResolvedAppError(planErrorKind, context, status)
  }

  if (status === 401) {
    return createResolvedAppError('auth_expired', context, status)
  }

  if (status === 403) {
    return createResolvedAppError('forbidden', context, status)
  }

  if (isProjectExpiredError(error, status)) {
    return createResolvedAppError('project_expired', context, status)
  }

  if (status === 404) {
    return createResolvedAppError('result_not_found', context, status)
  }

  if (status === 400 || status === 409) {
    return resolveBadRequestError(context, status)
  }

  if (status === 408 || status === 429 || (status && status >= 500 && status <= 599)) {
    return createResolvedAppError('server_error', context, status)
  }

  if (isNetworkError(error)) {
    return createResolvedAppError('network_error', context, status)
  }

  return createResolvedAppError('unknown', context, status)
}

/** Allows re-reading an existing resource, never starting another analysis. */
export function isRetryableReadError(error: unknown): boolean {
  const resolved = resolveAppError(error)
  return resolved.kind === 'network_error' || resolved.kind === 'server_error'
}

export function createAppError(
  kind: AppErrorKind,
  context: AppErrorContext = 'unknown',
  status: number | null = null
): ResolvedAppError {
  return createResolvedAppError(kind, context, status)
}
