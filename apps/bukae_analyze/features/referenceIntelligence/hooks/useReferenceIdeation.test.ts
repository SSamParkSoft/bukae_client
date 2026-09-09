// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ get: vi.fn(), userId: 'owner-a' as string | null }))
vi.mock('@/lib/services/referenceIdeation', () => ({ getReferenceIdeation: mocks.get }))
vi.mock('@/store/useAuthStore', () => ({
  useAuthStore: (selector: (state: { user: { id: string } | null }) => unknown) => selector({ user: mocks.userId ? { id: mocks.userId } : null }),
}))
import { useReferenceIdeation } from './useReferenceIdeation'

beforeEach(() => { vi.useFakeTimers(); mocks.get.mockReset(); mocks.userId = 'owner-a' })
afterEach(() => { cleanup(); vi.useRealTimers() })

describe('useReferenceIdeation', () => {
  it('updates both entitlement flags only for the current owner and ideation without refetching', async () => {
    mocks.get.mockResolvedValue({ referenceIdeationId: 'ideation-a', status: 'COMPLETED', result: { ideas: [] }, promptUnlocked: false, reportUnlocked: false })
    const { result, rerender } = renderHook(({ id }) => useReferenceIdeation(id), { initialProps: { id: 'ideation-a' } })
    await act(async () => {})
    const oldUpdate = result.current.updateEntitlements
    act(() => oldUpdate({ referenceIdeationId: 'different', promptUnlocked: true, reportUnlocked: true }))
    expect(result.current.status?.promptUnlocked).toBe(false)
    act(() => oldUpdate({ referenceIdeationId: 'ideation-a', promptUnlocked: true, reportUnlocked: true }))
    expect(result.current.status).toMatchObject({ promptUnlocked: true, reportUnlocked: true })
    expect(mocks.get).toHaveBeenCalledTimes(1)

    mocks.userId = 'owner-b'
    rerender({ id: 'ideation-a' })
    await act(async () => {})
    act(() => oldUpdate({ referenceIdeationId: 'ideation-a', promptUnlocked: true, reportUnlocked: true }))
    expect(result.current.status).toMatchObject({ promptUnlocked: false, reportUnlocked: false })
  })

  it('polls new API to completion and keeps the result without rendering it', async () => {
    const resultData = { schemaVersion: 'reference-ideation.v1', ideas: [] }
    mocks.get.mockResolvedValueOnce({ status: 'QUEUED', result: null })
      .mockResolvedValueOnce({ status: 'COMPLETED', result: resultData })
    const { result } = renderHook(() => useReferenceIdeation('ideation-a'))
    await act(async () => {})
    expect(result.current.isPolling).toBe(true)
    await act(async () => { await vi.advanceTimersByTimeAsync(2500) })
    expect(mocks.get).toHaveBeenLastCalledWith('ideation-a')
    expect(result.current.result).toEqual(resultData)
    expect(result.current.isPolling).toBe(false)
    await act(async () => { await vi.advanceTimersByTimeAsync(10000) })
    expect(mocks.get).toHaveBeenCalledTimes(2)
  })

  it.each(['FAILED', 'EXPIRED'])('stops at %s', async (status) => {
    mocks.get.mockResolvedValue({ status, result: null, failure: 'failed' })
    const { result } = renderHook(() => useReferenceIdeation('ideation-a'))
    await act(async () => { await vi.advanceTimersByTimeAsync(10000) })
    expect(result.current.status?.status).toBe(status)
    expect(result.current.isPolling).toBe(false)
    expect(mocks.get).toHaveBeenCalledTimes(1)
  })

  it('ignores previous request after identity changes and clears data on logout', async () => {
    let finishOld!: (value: unknown) => void
    mocks.get.mockReturnValueOnce(new Promise((resolve) => { finishOld = resolve }))
      .mockResolvedValue({ status: 'COMPLETED', result: { ideas: ['new'] } })
    const { result, rerender } = renderHook(({ id }) => useReferenceIdeation(id), { initialProps: { id: 'old' } })
    rerender({ id: 'new' })
    await act(async () => {})
    await act(async () => { finishOld({ status: 'COMPLETED', result: { ideas: ['old'] } }) })
    expect(result.current.result).toEqual({ ideas: ['new'] })
    mocks.userId = null
    rerender({ id: 'new' })
    expect(result.current.result).toBeNull()
  })

  it('does not fetch without an ID or user and exposes errors without polling forever', async () => {
    const { result, rerender } = renderHook(({ id }) => useReferenceIdeation(id), { initialProps: { id: null as string | null } })
    expect(mocks.get).not.toHaveBeenCalled()
    mocks.userId = null
    rerender({ id: 'new' })
    expect(mocks.get).not.toHaveBeenCalled()
    mocks.userId = 'owner-a'
    mocks.get.mockRejectedValue(new Error('unavailable'))
    rerender({ id: 'new' })
    await act(async () => { await vi.advanceTimersByTimeAsync(10000) })
    expect(result.current.error).toBeInstanceOf(Error)
    expect(result.current.isPolling).toBe(false)
    expect(mocks.get).toHaveBeenCalledTimes(1)
  })
})
