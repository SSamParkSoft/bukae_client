import { describe, expect, it } from 'vitest'
import { resolveAppError } from './appError'
import { ServiceResponseError } from '@/lib/services/apiError'

describe('resolveAppError', () => {
  it('maps 401 to auth_expired', () => {
    const error = resolveAppError(new ServiceResponseError('인증 실패', 401), 'planning_session_fetch')

    expect(error.kind).toBe('auth_expired')
    expect(error.status).toBe(401)
  })

  it('maps 403 to forbidden', () => {
    const error = resolveAppError(new ServiceResponseError('권한 없음', 403), 'generation_bootstrap')

    expect(error.kind).toBe('forbidden')
  })

  it('maps expired project responses to project_expired', () => {
    const error = resolveAppError(
      new ServiceResponseError('프로젝트 조회 실패', 410, '{"code":"PROJECT_EXPIRED"}'),
      'generation_bootstrap'
    )

    expect(error.kind).toBe('project_expired')
    expect(error.status).toBe(410)
  })

  it('uses context copy for planning setup bad requests', () => {
    const error = resolveAppError(
      new ServiceResponseError('기획 프리세팅 제출 실패', 400),
      'planning_setup_submit'
    )

    expect(error.kind).toBe('invalid_project_state')
    expect(error.title).toBe('기획 프리세팅을 제출할 수 없습니다')
  })

  it('maps PLAN001 through PLAN004 without generic status fallback', () => {
    const error = resolveAppError(
      new ServiceResponseError('벤치마크 URL 제출 실패', 402, '{"code":"PLAN001","message":"Beta 체험을 모두 사용했습니다."}'),
      'benchmark_url_submit'
    )

    expect(error.kind).toBe('beta_trial_exhausted')
    expect(error.status).toBe(402)
    expect(error.title).toBe('Beta 체험을 모두 사용했습니다')
    expect(resolveAppError(new ServiceResponseError('x', 403, '{"code":"PLAN002"}')).kind).toBe('pro_subscription_required')
    expect(resolveAppError(new ServiceResponseError('x', 409, '{"code":"PLAN003"}')).kind).toBe('plan_access_pending')
    expect(resolveAppError(new ServiceResponseError('x', 409, '{"code":"PLAN004"}')).kind).toBe('plan_operation_conflict')
  })

  it('maps server errors to server_error', () => {
    const error = resolveAppError(new ServiceResponseError('서버 실패', 503), 'generation_start')

    expect(error.kind).toBe('server_error')
  })

  it('maps fetch type errors to network_error', () => {
    const error = resolveAppError(new TypeError('fetch failed'), 'analysis_polling')

    expect(error.kind).toBe('network_error')
  })

  it('keeps string-form status fallback for legacy service errors', () => {
    const error = resolveAppError(new Error('기획 세션 조회 실패 (404)'), 'planning_session_fetch')

    expect(error.kind).toBe('invalid_project_state')
    expect(error.status).toBe(404)
  })
})
