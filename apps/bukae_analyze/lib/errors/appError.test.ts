import { describe, expect, it } from 'vitest'
import { isRetryableReadError, resolveAppError } from './appError'
import { ServiceResponseError } from '@/lib/services/apiError'
import { z } from 'zod'

describe('resolveAppError', () => {
  it('maps 401 to auth_expired', () => {
    const error = resolveAppError(new ServiceResponseError('인증 실패', 401), 'analysis_bootstrap')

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

  it('uses context copy for historical analysis bad requests', () => {
    const error = resolveAppError(
      new ServiceResponseError('분석 조회 실패', 400),
      'analysis_bootstrap'
    )

    expect(error.kind).toBe('invalid_project_state')
    expect(error.title).toBe('분석 결과를 불러올 수 없습니다')
  })

  it('maps PLAN001 through PLAN004 without generic status fallback', () => {
    const error = resolveAppError(
      new ServiceResponseError('벤치마크 URL 제출 실패', 402, '{"code":"PLAN001","message":"Beta 체험을 모두 사용했습니다."}'),
      'benchmark_url_submit'
    )

    expect(error.kind).toBe('beta_trial_exhausted')
    expect(error.status).toBe(402)
    expect(error.title).toBe('Beta 체험을 모두 사용했어요')
    expect(resolveAppError(new ServiceResponseError('x', 403, '{"code":"PLAN002"}')).kind).toBe('pro_subscription_required')
    expect(resolveAppError(new ServiceResponseError('x', 409, '{"code":"PLAN003"}')).kind).toBe('plan_access_pending')
    expect(resolveAppError(new ServiceResponseError('x', 409, '{"code":"PLAN004"}')).kind).toBe('plan_operation_conflict')
  })

  it('maps server errors to server_error', () => {
    const error = resolveAppError(new ServiceResponseError('서버 실패', 503), 'generation_bootstrap')

    expect(error.kind).toBe('server_error')
  })

  it('maps fetch type errors to network_error', () => {
    const error = resolveAppError(new TypeError('fetch failed'), 'analysis_polling')

    expect(error.kind).toBe('network_error')
  })

  it('keeps string-form status fallback for legacy service errors', () => {
    const error = resolveAppError(new Error('분석 결과 조회 실패 (404)'), 'analysis_bootstrap')

    expect(error.kind).toBe('result_not_found')
    expect(error.status).toBe(404)
  })

  it('offers only a read retry for transient request failures', () => {
    for (const status of [408, 429, 500, 502, 503]) {
      expect(isRetryableReadError(new ServiceResponseError('조회 실패', status))).toBe(true)
    }
    for (const status of [400, 401, 403, 404, 409, 410, 422]) {
      expect(isRetryableReadError(new ServiceResponseError('조회 실패', status))).toBe(false)
    }
    expect(isRetryableReadError(new TypeError('Failed to fetch'))).toBe(true)
    expect(isRetryableReadError(new Error('unknown'))).toBe(false)
    expect(isRetryableReadError(new ServiceResponseError('조회 실패', 503, '{"code":"PLAN003"}'))).toBe(false)
  })

  it('does not mistake invalid response data or programming errors for network failures', () => {
    const parsed = z.object({ id: z.string() }).safeParse({ id: 1 })
    expect(parsed.success).toBe(false)
    if (parsed.success) throw new Error('Expected invalid response fixture')
    expect(resolveAppError(parsed.error).kind).toBe('invalid_response')
    expect(isRetryableReadError(parsed.error)).toBe(false)
    expect(resolveAppError(new SyntaxError('Unexpected token in JSON')).kind).toBe('invalid_response')
    expect(isRetryableReadError(new TypeError('Cannot read properties of undefined'))).toBe(false)
  })

  it('does not assert a conflicting request is still in progress', () => {
    const error = resolveAppError(new ServiceResponseError('요청 실패', 409, '{"code":"PLAN004"}'))
    expect(error.title).toBe('요청 상태를 확인해 주세요')
  })
})
