// @vitest-environment jsdom

import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import completed from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-completed.json'
import type { ReferenceIdeation } from '@/lib/types/domain/referenceIdeation'
import { ServiceResponseError } from '@/lib/services/apiError'

const mocks = vi.hoisted(() => ({ detail: vi.fn(), sources: vi.fn(), unlock: vi.fn(), build: vi.fn(), copy: vi.fn(), invalidate: vi.fn(), owner: 'owner-a' as string | null }))
vi.mock('@/lib/services/referenceIdeation', () => ({ getReferenceIdeation: mocks.detail, unlockReferenceIdeationArtifact: mocks.unlock }))
vi.mock('@/lib/services/referenceIdeationPrompt', () => ({ getReferenceIdeationPromptSources: mocks.sources }))
vi.mock('../lib/referenceIdeationPrompt', () => ({ buildReferenceIdeationPrompt: mocks.build }))
vi.mock('../lib/prompt', () => ({ copyPromptText: mocks.copy }))
vi.mock('@/lib/services/creditQuery', () => ({ invalidateCreditCaches: mocks.invalidate }))
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }))
vi.mock('@/store/useAuthStore', () => ({ useAuthStore: Object.assign(
  (selector: (state: { user: { id: string } | null }) => unknown) => selector({ user: mocks.owner ? { id: mocks.owner } : null }),
  { getState: () => ({ user: mocks.owner ? { id: mocks.owner } : null }) },
) }))
import { useReferenceIdeationPrompt } from './useReferenceIdeationPrompt'

const ideation = { ...completed, promptUnlocked: false, reportUnlocked: false } as ReferenceIdeation
const unlocked = { referenceIdeationId: ideation.referenceIdeationId, artifactType: 'PROMPT', unlocked: true, chargedNow: true, chargedCredits: 200, remainingBalance: 2800, promptUnlocked: true, reportUnlocked: true, idempotentReplay: false }

beforeEach(() => {
  vi.clearAllMocks()
  window.sessionStorage.clear()
  mocks.owner = 'owner-a'
  mocks.detail.mockResolvedValue(ideation)
  mocks.sources.mockResolvedValue([])
  mocks.unlock.mockResolvedValue(unlocked)
  mocks.build.mockReturnValue('완성된 기획 인사이트 프롬프트')
  mocks.copy.mockResolvedValue(true)
  mocks.invalidate.mockResolvedValue(undefined)
})
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllEnvs() })

describe('useReferenceIdeationPrompt', () => {
  it('prepares for consent without a rollout environment variable or automatic purchase', async () => {
    vi.stubEnv('NEXT_PUBLIC_REFERENCE_IDEATION_ARTIFACT_UNLOCK_ENABLED', undefined)
    const { result } = renderHook(() => useReferenceIdeationPrompt(ideation, vi.fn()))
    await act(() => result.current.start())
    expect(result.current.phase).toBe('confirm')
    expect(result.current.promptText).toBeNull()
    expect(mocks.detail).toHaveBeenCalledWith(ideation.referenceIdeationId)
    expect(mocks.unlock).not.toHaveBeenCalled()
  })

  it('does not prepare or purchase without an authenticated owner', async () => {
    mocks.owner = null
    const { result } = renderHook(() => useReferenceIdeationPrompt(ideation, vi.fn()))
    await act(() => result.current.start())
    await act(() => result.current.confirm())
    expect(mocks.detail).not.toHaveBeenCalled()
    expect(mocks.unlock).not.toHaveBeenCalled()
  })

  it('prepares before consent, keeps content hidden, and reflects both entitlements after purchase', async () => {
    const update = vi.fn()
    const { result } = renderHook(() => useReferenceIdeationPrompt(ideation, update))
    await act(() => result.current.start())
    expect(result.current.phase).toBe('confirm')
    expect(result.current.promptText).toBeNull()
    expect(mocks.sources).toHaveBeenCalledWith(ideation)
    expect(mocks.unlock).not.toHaveBeenCalled()
    await act(() => result.current.confirm())
    expect(mocks.unlock).toHaveBeenCalledWith(ideation.referenceIdeationId, 'PROMPT', expect.any(String))
    expect(update).toHaveBeenLastCalledWith(expect.objectContaining({ promptUnlocked: true, reportUnlocked: true }))
    expect(mocks.invalidate).toHaveBeenCalledOnce()
    expect(result.current.phase).toBe('ready')
    expect(result.current.promptText).toBe('완성된 기획 인사이트 프롬프트')
    await act(() => result.current.copy())
    expect(result.current.copied).toBe(true)
    act(() => result.current.closeAgentPicker())
    expect(result.current.copied).toBe(false)
    expect(result.current.phase).toBe('ready')
    expect(result.current.promptText).toBe('완성된 기획 인사이트 프롬프트')
    await act(() => result.current.copy())
    expect(result.current.copied).toBe(true)
    expect(mocks.unlock).toHaveBeenCalledTimes(1)
  })

  it.each(['sources', 'build'] as const)('never purchases when %s preparation fails', async (step) => {
    if (step === 'sources') mocks.sources.mockRejectedValueOnce(new Error('deleted'))
    else mocks.build.mockImplementationOnce(() => { throw new Error('invalid') })
    const { result } = renderHook(() => useReferenceIdeationPrompt(ideation, vi.fn()))
    await act(() => result.current.start())
    await act(() => result.current.confirm())
    expect(result.current.phase).toBe('error')
    expect(result.current.promptText).toBeNull()
    expect(mocks.unlock).not.toHaveBeenCalled()
  })

  it('deduplicates clicks and retries an uncertain unlock with the same key', async () => {
    mocks.unlock.mockRejectedValueOnce(new TypeError('network'))
    const { result } = renderHook(() => useReferenceIdeationPrompt(ideation, vi.fn()))
    await act(() => result.current.start())
    await act(async () => { await Promise.all([result.current.confirm(), result.current.confirm()]) })
    expect(mocks.unlock).toHaveBeenCalledTimes(1)
    expect(result.current.phase).toBe('error')
    expect(result.current.promptText).toBeNull()
    mocks.unlock.mockResolvedValueOnce({ ...unlocked, chargedNow: false, chargedCredits: 0, idempotentReplay: true })
    await act(() => result.current.retry())
    expect(mocks.unlock.mock.calls[1][2]).toBe(mocks.unlock.mock.calls[0][2])
    expect(result.current.phase).toBe('ready')
  })

  it('retains an uncertain purchase key after leaving and remounting the screen', async () => {
    mocks.unlock.mockRejectedValueOnce(new TypeError('response lost'))
    const first = renderHook(() => useReferenceIdeationPrompt(ideation, vi.fn()))
    await act(() => first.result.current.start())
    await act(() => first.result.current.confirm())
    first.unmount()
    const second = renderHook(() => useReferenceIdeationPrompt(ideation, vi.fn()))
    await act(() => second.result.current.start())
    await act(() => second.result.current.confirm())
    expect(mocks.unlock.mock.calls[1][2]).toBe(mocks.unlock.mock.calls[0][2])
    expect(second.result.current.phase).toBe('ready')
  })

  it('recovers paid state and refreshes credits after losing the unlock reply', async () => {
    mocks.unlock.mockRejectedValueOnce(new TypeError('response lost'))
    const { result } = renderHook(() => useReferenceIdeationPrompt(ideation, vi.fn()))
    await act(() => result.current.start())
    await act(() => result.current.confirm())
    act(() => result.current.close())
    mocks.detail.mockResolvedValueOnce({ ...ideation, promptUnlocked: true })
    await act(() => result.current.start())
    expect(result.current.phase).toBe('ready')
    expect(mocks.unlock).toHaveBeenCalledTimes(1)
    expect(mocks.invalidate).toHaveBeenCalledOnce()
  })

  it('does not purchase if the retry key cannot be safely stored', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => { throw new Error('storage blocked') })
    const { result } = renderHook(() => useReferenceIdeationPrompt(ideation, vi.fn()))
    await act(() => result.current.start())
    await act(() => result.current.confirm())
    expect(mocks.unlock).not.toHaveBeenCalled()
    expect(result.current.phase).toBe('error')
    expect(result.current.error).toContain('저장공간')
  })

  it('refreshes credits for a confirmed purchase after leaving, without updating the old UI', async () => {
    const update = vi.fn()
    let finish!: (value: unknown) => void
    mocks.unlock.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve }))
    const { result, unmount } = renderHook(() => useReferenceIdeationPrompt(ideation, update))
    await act(() => result.current.start())
    let purchase!: Promise<void>
    act(() => { purchase = result.current.confirm() })
    update.mockClear()
    unmount()
    await act(async () => { finish(unlocked); await purchase })
    expect(mocks.invalidate).toHaveBeenCalledOnce()
    expect(update).not.toHaveBeenCalled()
  })

  it('keeps paid entitlement after local failure and opens without another purchase on retry', async () => {
    const paid = { ...ideation, promptUnlocked: true }
    mocks.detail.mockResolvedValue(paid)
    mocks.build.mockImplementationOnce(() => { throw new Error('generation failed') })
    const update = vi.fn()
    const { result } = renderHook(() => useReferenceIdeationPrompt(paid, update))
    await act(() => result.current.start())
    expect(result.current.phase).toBe('error')
    expect(update).toHaveBeenCalledWith(paid)
    await act(() => result.current.retry())
    expect(result.current.phase).toBe('ready')
    expect(mocks.unlock).not.toHaveBeenCalled()
  })

  it.each([
    { ...unlocked, referenceIdeationId: 'wrong' },
    { ...unlocked, artifactType: 'REPORT' },
    { ...unlocked, unlocked: false },
    { ...unlocked, promptUnlocked: false },
  ])('does not expose content for a mismatched or ungranted response', async (response) => {
    mocks.unlock.mockResolvedValueOnce(response)
    const { result } = renderHook(() => useReferenceIdeationPrompt(ideation, vi.fn()))
    await act(() => result.current.start())
    await act(() => result.current.confirm())
    expect(result.current.phase).toBe('error')
    expect(result.current.promptText).toBeNull()
    expect(mocks.invalidate).not.toHaveBeenCalled()
  })

  it('uses the error code and does not interpret translated error text', async () => {
    mocks.unlock.mockRejectedValueOnce(new ServiceResponseError('unlock', 402, JSON.stringify({ code: 'U003', message: 'anything' })))
    const { result } = renderHook(() => useReferenceIdeationPrompt(ideation, vi.fn()))
    await act(() => result.current.start())
    await act(() => result.current.confirm())
    expect(result.current.error).toContain('크레딧이 부족')
    expect(result.current.insufficientCredit).toBe(true)
  })

  it('uses separate keys for separate ideations and rejects late replies after owner change', async () => {
    const update = vi.fn()
    const { result, rerender } = renderHook(({ item }) => useReferenceIdeationPrompt(item, update), { initialProps: { item: ideation } })
    await act(() => result.current.start())
    await act(() => result.current.confirm())
    const other = { ...ideation, referenceIdeationId: '44444444-4444-4444-8444-444444444444' }
    mocks.detail.mockResolvedValue(other)
    rerender({ item: other })
    await act(() => result.current.start())
    let finish!: (value: unknown) => void
    mocks.unlock.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve }))
    let purchase!: Promise<void>
    act(() => { purchase = result.current.confirm() })
    expect(mocks.unlock.mock.calls[1][2]).not.toBe(mocks.unlock.mock.calls[0][2])
    update.mockClear()
    mocks.owner = 'owner-b'
    rerender({ item: other })
    await act(async () => { finish({ ...unlocked, referenceIdeationId: other.referenceIdeationId }); await purchase })
    expect(result.current.promptText).toBeNull()
    expect(update).not.toHaveBeenCalled()
  })

  it('does not turn a clipboard failure into a purchase failure', async () => {
    mocks.detail.mockResolvedValue({ ...ideation, promptUnlocked: true })
    mocks.copy.mockResolvedValueOnce(false)
    const { result } = renderHook(() => useReferenceIdeationPrompt(ideation, vi.fn()))
    await act(() => result.current.start())
    await act(() => result.current.copy())
    expect(result.current.phase).toBe('ready')
    expect(result.current.copied).toBe(false)
    expect(result.current.copyError).toBeTruthy()
    expect(mocks.unlock).not.toHaveBeenCalled()
  })
})
