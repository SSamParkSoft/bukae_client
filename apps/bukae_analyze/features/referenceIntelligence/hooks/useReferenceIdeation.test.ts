// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ get: vi.fn(), userId: 'owner-a' as string | null }))
vi.mock('@/lib/services/referenceIdeation', () => ({ getReferenceIdeation: mocks.get }))
vi.mock('@/store/useAuthStore', () => ({
  useAuthStore: (selector: (state: { user: { id: string } | null }) => unknown) => selector({ user: mocks.userId ? { id: mocks.userId } : null }),
}))
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn() }) }))
import { useReferenceIdeation } from './useReferenceIdeation'

beforeEach(() => { vi.useFakeTimers(); mocks.get.mockReset(); mocks.userId = 'owner-a' })
afterEach(() => { cleanup(); vi.useRealTimers() })

describe('useReferenceIdeation', () => {
  it('refreshes the authoritative resource for the current owner', async () => {
    mocks.get
      .mockResolvedValueOnce({ referenceIdeationId: 'ideation-a', status: 'COMPLETED', result: { ideas: [] }, promptAvailable: false, reportAvailable: false })
      .mockResolvedValueOnce({ referenceIdeationId: 'ideation-a', status: 'COMPLETED', result: { ideas: [] }, promptAvailable: true, reportAvailable: true })
    const { result } = renderHook(() => useReferenceIdeation('ideation-a'))
    await act(async () => {})
    await act(async () => { await result.current.refresh() })
    expect(result.current.status).toMatchObject({ promptAvailable: true, reportAvailable: true })
    expect(mocks.get).toHaveBeenCalledTimes(2)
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

it('retains a valid result on same-ID refresh failure and fences refresh after ID switch', async () => {
  const current = { status: 'COMPLETED', result: { ideas: ['retained'] } }
  mocks.get.mockResolvedValueOnce(current).mockRejectedValueOnce(new TypeError('offline'))
  const { result, rerender } = renderHook(({ id }) => useReferenceIdeation(id), { initialProps: { id: 'old' } })
  await act(async () => {})
  await act(async () => { await result.current.refresh() })
  expect(result.current.result).toEqual(current.result)
  expect(result.current.error).toBeInstanceOf(TypeError)
  let finish!: (response: unknown) => void
  mocks.get.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve })).mockResolvedValue({ status: 'COMPLETED', result: { ideas: ['new'] } })
  let old!: Promise<unknown>
  act(() => { old = result.current.refresh() })
  rerender({ id: 'new' })
  expect(result.current.result).toBeNull()
  await act(async () => {})
  await act(async () => { finish(current); await old })
  expect(result.current.result).toEqual({ ideas: ['new'] })
})

it('resumes ideation polling after a manual GET retry', async () => {
  mocks.get.mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce({ status: 'ANALYZING', result: null }).mockResolvedValue({ status: 'COMPLETED', result: { ideas: [] } })
  const { result } = renderHook(() => useReferenceIdeation('ideation-a'))
  await act(async () => {})
  expect(result.current.error).toBeInstanceOf(TypeError)
  await act(async () => { await result.current.refresh() })
  expect(result.current.status?.status).toBe('ANALYZING')
  await act(async () => { await vi.advanceTimersByTimeAsync(2500) })
  expect(result.current.status?.status).toBe('COMPLETED')
  expect(mocks.get).toHaveBeenCalledTimes(3)
})
