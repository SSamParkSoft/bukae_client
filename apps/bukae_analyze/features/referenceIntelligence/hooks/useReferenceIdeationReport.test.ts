// @vitest-environment jsdom

import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import completed from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-completed.json'
import type { ReferenceIdeation } from '@/lib/types/domain/referenceIdeation'
import { ServiceResponseError } from '@/lib/services/apiError'

const mocks = vi.hoisted(() => ({ detail: vi.fn(), sources: vi.fn(), unlock: vi.fn(), build: vi.fn(), blob: vi.fn(), invalidate: vi.fn(), owner: 'owner-a' as string | null }))
vi.mock('@/lib/services/referenceIdeation', () => ({ getReferenceIdeation: mocks.detail, unlockReferenceIdeationArtifact: mocks.unlock }))
vi.mock('@/lib/services/referenceIdeationPrompt', () => ({ getReferenceIdeationPromptSources: mocks.sources }))
vi.mock('../lib/referenceIdeationReport', () => ({ buildReferenceIdeationReport: mocks.build }))
vi.mock('../lib/referenceIdeationReportPdf', () => ({ createReferenceIdeationReportBlob: mocks.blob }))
vi.mock('@/lib/services/creditQuery', () => ({ invalidateCreditCaches: mocks.invalidate }))
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }))
vi.mock('@/store/useAuthStore', () => ({ useAuthStore: Object.assign(
  (selector: (state: { user: { id: string } | null }) => unknown) => selector({ user: mocks.owner ? { id: mocks.owner } : null }),
  { getState: () => ({ user: mocks.owner ? { id: mocks.owner } : null }) },
) }))
import { useReferenceIdeationReport } from './useReferenceIdeationReport'
import { getReferenceIdeationPurchaseKey } from '../lib/referenceIdeationPurchaseKey'

const ideation = { ...completed, promptUnlocked: false, reportUnlocked: false } as ReferenceIdeation
const entitlement = { referenceIdeationId: ideation.referenceIdeationId, artifactType: 'REPORT', unlocked: true, chargedNow: true, chargedCredits: 100, remainingBalance: 2900, promptUnlocked: true, reportUnlocked: true, idempotentReplay: false }
const reportData = { title: 'report data' }

beforeEach(() => {
  vi.clearAllMocks()
  window.sessionStorage.clear()
  mocks.owner = 'owner-a'
  mocks.detail.mockResolvedValue(ideation)
  mocks.sources.mockResolvedValue([])
  mocks.build.mockReturnValue(reportData)
  mocks.blob.mockResolvedValue(new Blob(['pdf'], { type: 'application/pdf' }))
  mocks.unlock.mockResolvedValue(entitlement)
  mocks.invalidate.mockResolvedValue(undefined)
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:report'), revokeObjectURL: vi.fn() }))
  vi.spyOn(window, 'open').mockReturnValue(null)
})
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('useReferenceIdeationReport', () => {
  it('validates before consent and uses REPORT before generating or exposing a PDF', async () => {
    const update = vi.fn()
    const { result } = renderHook(() => useReferenceIdeationReport(ideation, update))
    await act(() => result.current.start())
    expect(result.current.phase).toBe('confirm')
    expect(result.current.objectUrl).toBeNull()
    expect(mocks.build).toHaveBeenCalledWith(ideation, [])
    expect(mocks.unlock).not.toHaveBeenCalled()
    expect(mocks.blob).not.toHaveBeenCalled()
    await act(() => result.current.confirm())
    expect(mocks.unlock).toHaveBeenCalledWith(ideation.referenceIdeationId, 'REPORT', expect.any(String))
    expect(update).toHaveBeenLastCalledWith(entitlement)
    expect(mocks.invalidate).toHaveBeenCalledOnce()
    expect(mocks.blob).toHaveBeenCalledWith(reportData)
    expect(result.current.objectUrl).toBe('blob:report')
    expect(result.current.phase).toBe('ready')
  })

  it.each(['sources', 'build'] as const)('never purchases when %s fails', async (step) => {
    if (step === 'sources') mocks.sources.mockRejectedValueOnce(new Error('deleted'))
    else mocks.build.mockImplementationOnce(() => { throw new Error('invalid') })
    const { result } = renderHook(() => useReferenceIdeationReport(ideation, vi.fn()))
    await act(() => result.current.start())
    await act(() => result.current.confirm())
    expect(result.current.phase).toBe('error')
    expect(mocks.unlock).not.toHaveBeenCalled()
    expect(mocks.blob).not.toHaveBeenCalled()
  })

  it('does nothing without an authenticated owner', async () => {
    mocks.owner = null
    const { result } = renderHook(() => useReferenceIdeationReport(ideation, vi.fn()))
    await act(() => result.current.start())
    await act(() => result.current.confirm())
    expect(mocks.detail).not.toHaveBeenCalled()
    expect(mocks.unlock).not.toHaveBeenCalled()
  })

  it('deduplicates clicks and preserves an uncertain REPORT key across retry and remount, separate from PROMPT', async () => {
    const promptKey = getReferenceIdeationPurchaseKey(JSON.stringify(['owner-a', ideation.referenceIdeationId]), 'PROMPT')
    mocks.unlock.mockRejectedValueOnce(new TypeError('lost reply'))
    const first = renderHook(() => useReferenceIdeationReport(ideation, vi.fn()))
    await act(() => first.result.current.start())
    await act(async () => { await Promise.all([first.result.current.confirm(), first.result.current.confirm()]) })
    expect(mocks.unlock).toHaveBeenCalledTimes(1)
    const key = mocks.unlock.mock.calls[0][2]
    expect(key).not.toBe(promptKey)
    mocks.unlock.mockRejectedValueOnce(new TypeError('lost again'))
    await act(() => first.result.current.retry())
    expect(mocks.unlock.mock.calls[1][2]).toBe(key)
    first.unmount()
    const second = renderHook(() => useReferenceIdeationReport(ideation, vi.fn()))
    await act(() => second.result.current.start())
    await act(() => second.result.current.confirm())
    expect(mocks.unlock.mock.calls[2][2]).toBe(key)
  })

  it('does not purchase when the retry key cannot be stored', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => { throw new Error('blocked') })
    const { result } = renderHook(() => useReferenceIdeationReport(ideation, vi.fn()))
    await act(() => result.current.start())
    await act(() => result.current.confirm())
    expect(mocks.unlock).not.toHaveBeenCalled()
    expect(result.current.error).toContain('저장공간')
  })

  it.each([
    { ...entitlement, referenceIdeationId: 'wrong' },
    { ...entitlement, artifactType: 'PROMPT' },
    { ...entitlement, unlocked: false },
    { ...entitlement, reportUnlocked: false },
  ])('does not render or expose for a mismatched or ungranted response', async (response) => {
    mocks.unlock.mockResolvedValueOnce(response)
    const { result } = renderHook(() => useReferenceIdeationReport(ideation, vi.fn()))
    await act(() => result.current.start())
    await act(() => result.current.confirm())
    expect(result.current.phase).toBe('error')
    expect(result.current.objectUrl).toBeNull()
    expect(mocks.blob).not.toHaveBeenCalled()
    expect(mocks.invalidate).not.toHaveBeenCalled()
  })

  it('retains purchase after PDF generation failure and retries generation without another unlock', async () => {
    mocks.blob.mockRejectedValueOnce(new Error('render failure'))
    const update = vi.fn()
    const { result } = renderHook(() => useReferenceIdeationReport(ideation, update))
    await act(() => result.current.start())
    await act(() => result.current.confirm())
    expect(result.current.phase).toBe('error')
    expect(update).toHaveBeenLastCalledWith(entitlement)
    await act(() => result.current.retry())
    expect(result.current.phase).toBe('ready')
    expect(mocks.unlock).toHaveBeenCalledTimes(1)
    expect(mocks.blob).toHaveBeenCalledTimes(2)
  })

  it('reopens a paid report without purchase and revokes URLs on close and unmount', async () => {
    mocks.detail.mockResolvedValue({ ...ideation, reportUnlocked: true })
    const { result, unmount } = renderHook(() => useReferenceIdeationReport(ideation, vi.fn()))
    await act(() => result.current.start())
    expect(result.current.phase).toBe('ready')
    expect(mocks.unlock).not.toHaveBeenCalled()
    act(() => result.current.close())
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1)
    await act(() => result.current.start())
    unmount()
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2)
  })

  it('handles insufficient credits without generating', async () => {
    mocks.unlock.mockRejectedValueOnce(new ServiceResponseError('unlock', 402, JSON.stringify({ code: 'U003' })))
    const { result } = renderHook(() => useReferenceIdeationReport(ideation, vi.fn()))
    await act(() => result.current.start())
    await act(() => result.current.confirm())
    expect(result.current.error).toContain('크레딧이 부족')
    expect(result.current.insufficientCredit).toBe(true)
    expect(mocks.blob).not.toHaveBeenCalled()
  })

  it('refreshes credits for a late purchase after unmount without starting PDF generation', async () => {
    let finish!: (value: unknown) => void
    mocks.unlock.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve }))
    const update = vi.fn()
    const { result, unmount } = renderHook(() => useReferenceIdeationReport(ideation, update))
    await act(() => result.current.start())
    let purchase!: Promise<void>
    act(() => { purchase = result.current.confirm() })
    update.mockClear()
    unmount()
    await act(async () => { finish(entitlement); await purchase })
    expect(mocks.invalidate).toHaveBeenCalledOnce()
    expect(update).not.toHaveBeenCalled()
    expect(mocks.blob).not.toHaveBeenCalled()
  })

  it('ignores a render reply after owner change and separates new-owner purchase keys', async () => {
    let finish!: (value: Blob) => void
    mocks.blob.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve }))
    const { result, rerender } = renderHook(() => useReferenceIdeationReport(ideation, vi.fn()))
    await act(() => result.current.start())
    let purchase!: Promise<void>
    await act(async () => { purchase = result.current.confirm(); await Promise.resolve() })
    mocks.owner = 'owner-b'
    rerender()
    await act(async () => { finish(new Blob(['pdf'])); await purchase })
    expect(result.current.objectUrl).toBeNull()
    expect(URL.createObjectURL).not.toHaveBeenCalled()
    await act(() => result.current.start())
    await act(() => result.current.confirm())
    expect(mocks.unlock.mock.calls[1][2]).not.toBe(mocks.unlock.mock.calls[0][2])
  })
})
