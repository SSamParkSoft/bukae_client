// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { canReanalyzeFailure, referenceFailurePresentation } from '@/lib/errors/referenceFailure'
import { isReanalysisSourceUrl, useReanalysisAction } from './useReanalysis'

afterEach(cleanup)

describe('reanalysis intention', () => {
  it('requires identity and a valid HTTP source URL', () => {
    expect(isReanalysisSourceUrl('https://youtube.com/watch?v=abc')).toBe(true)
    expect(isReanalysisSourceUrl('javascript:alert(1)')).toBe(false)
    expect(isReanalysisSourceUrl('broken')).toBe(false)
    const { result } = renderHook(() => useReanalysisAction(null, { sourceUrl: 'https://example.com' }, vi.fn(), vi.fn()))
    expect(result.current.canReanalyze).toBe(false)
  })
  it('requires failed status, explicit retryable and a known code', () => {
    for (const code of ['KOREAN_NARRATIVE_REQUIRED', 'MODEL_OUTPUT_INVALID', 'PROVIDER_TEMPORARY_ERROR', 'PROVIDER_RATE_LIMITED']) {
      expect(canReanalyzeFailure('FAILED', { code, retryable: true })).toBe(true)
      expect(canReanalyzeFailure('EXPIRED', { code, retryable: true })).toBe(false)
      expect(canReanalyzeFailure('FAILED', { code, retryable: false })).toBe(false)
    }
    expect(canReanalyzeFailure('FAILED', { code: 'INTERNAL', retryable: true })).toBe(false)
    expect(canReanalyzeFailure('FAILED', { code: 'UNKNOWN', retryable: true })).toBe(false)
    expect(referenceFailurePresentation('SOURCE_UNAVAILABLE').description).toContain('공개 상태')
  })

  it('blocks double clicks and preserves exact snapshot and key after a lost response', async () => {
    let reject!: (error: Error) => void
    const create = vi.fn().mockImplementationOnce(() => new Promise<string>((_resolve, rejectPromise) => { reject = rejectPromise })).mockResolvedValue('new-id')
    const accepted = vi.fn()
    const first = { sources: [{ sourceId: 'b', referenceAnalysisId: 'analysis-b' }, { sourceId: 'a', referenceAnalysisId: 'analysis-a' }] }
    const { result, rerender } = renderHook(({ request }) => useReanalysisAction('old', request, create, accepted), { initialProps: { request: first } })
    let pending!: Promise<string | null>
    act(() => { pending = result.current.reanalyze() })
    await act(async () => { expect(await result.current.reanalyze()).toBeNull() })
    expect(create).toHaveBeenCalledTimes(1)
    await act(async () => { reject(new TypeError('network')); await pending })
    rerender({ request: { sources: [...first.sources].reverse() } })
    await act(async () => { expect(await result.current.reanalyze()).toBe('new-id') })
    expect(create.mock.calls[1]).toEqual(create.mock.calls[0])
    expect(create.mock.calls[1][0]).toEqual(first)
    expect(accepted).toHaveBeenCalledOnce()
    expect(result.current.isReanalyzing).toBe(true)
    await act(async () => { expect(await result.current.reanalyze()).toBeNull() })
    expect(create).toHaveBeenCalledTimes(2)
  })

  it('ignores acceptance after ID change and starts a fresh intention for the new ID', async () => {
    let finish!: (id: string) => void
    const create = vi.fn().mockImplementationOnce(() => new Promise<string>((resolve) => { finish = resolve })).mockResolvedValue('new-id')
    const accepted = vi.fn()
    const { result, rerender } = renderHook(({ id }) => useReanalysisAction(id, { sourceUrl: id }, create, accepted), { initialProps: { id: 'old' } })
    let old!: Promise<string | null>
    act(() => { old = result.current.reanalyze() })
    rerender({ id: 'new' })
    await act(async () => { finish('stale-id'); expect(await old).toBeNull() })
    expect(accepted).not.toHaveBeenCalled()
    await act(async () => { await result.current.reanalyze() })
    expect(create.mock.calls[1][1]).not.toBe(create.mock.calls[0][1])
  })
})
