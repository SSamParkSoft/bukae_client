// @vitest-environment jsdom

import { createElement, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import fixture from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-completed.json'
import type { ReferenceIdeation } from '@/lib/types/domain/referenceIdeation'
import { ServiceResponseError } from '@/lib/services/apiError'

const mocks = vi.hoisted(() => ({ detail: vi.fn(), use: vi.fn(), sources: vi.fn(), build: vi.fn() }))
vi.mock('@/lib/services/referenceIdeation', () => ({ getReferenceIdeation: mocks.detail, recordReferenceIdeationArtifactUse: mocks.use }))
vi.mock('@/lib/services/referenceIdeationPrompt', () => ({ getReferenceIdeationPromptSources: mocks.sources }))
vi.mock('../lib/referenceIdeationPrompt', () => ({ buildReferenceIdeationPrompt: mocks.build }))
vi.mock('@/store/useAuthStore', () => ({ useAuthStore: Object.assign(
  (selector: (state: { user: { id: string } }) => unknown) => selector({ user: { id: 'owner-a' } }),
  { getState: () => ({ user: { id: 'owner-a' } }) },
) }))

import { useReferenceIdeationPrompt } from './useReferenceIdeationPrompt'

const ideation = fixture as ReferenceIdeation
const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client: new QueryClient() }, children)

beforeEach(() => {
  vi.clearAllMocks()
  mocks.detail.mockResolvedValue({ ...ideation, promptAvailable: true })
  mocks.sources.mockResolvedValue([])
  mocks.build.mockReturnValue('prepared prompt')
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn().mockResolvedValue(undefined) } })
})
afterEach(cleanup)

describe('useReferenceIdeationPrompt', () => {
  it('opens an available prompt without recording use, then records the actual copy and reuses its key on retry', async () => {
    mocks.use
      .mockRejectedValueOnce(new ServiceResponseError('pending', 409, JSON.stringify({ code: 'PLAN003' })))
      .mockResolvedValueOnce({ commonAnalysisId: ideation.referenceIdeationId, artifactType: 'PROMPT', allowed: true })
    const refresh = vi.fn().mockResolvedValue({ ...ideation, promptAvailable: true })
    const hook = renderHook(() => useReferenceIdeationPrompt(ideation, refresh), { wrapper })

    await act(() => hook.result.current.start())
    expect(hook.result.current.phase).toBe('ready')
    expect(mocks.use).not.toHaveBeenCalled()
    await act(() => hook.result.current.copy())
    expect(hook.result.current.retryStep).toBe('use')
    await act(() => hook.result.current.retry())
    await waitFor(() => expect(hook.result.current.phase).toBe('ready'))

    expect(mocks.use).toHaveBeenCalledTimes(2)
    expect(mocks.use.mock.calls[0]?.[2]).toBe(mocks.use.mock.calls[1]?.[2])
    expect(hook.result.current.promptText).toBe('prepared prompt')
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('prepared prompt')
  })

  it('does not expose or record a prompt when resource availability denies it', async () => {
    mocks.detail.mockResolvedValue({ ...ideation, promptAvailable: false })
    const hook = renderHook(() => useReferenceIdeationPrompt(ideation, vi.fn()), { wrapper })

    await act(() => hook.result.current.start())

    expect(hook.result.current.phase).toBe('error')
    expect(hook.result.current.planRequired).toBe(true)
    expect(hook.result.current.promptText).toBeNull()
    expect(mocks.use).not.toHaveBeenCalled()
  })

  it('shows recovery guidance for unavailable resources while membership recovery is pending', async () => {
    mocks.detail.mockResolvedValue({ ...ideation, promptAvailable: false })
    const hook = renderHook(() => useReferenceIdeationPrompt(ideation, vi.fn(), 'RECOVERY_PENDING'), { wrapper })

    await act(() => hook.result.current.start())

    expect(hook.result.current.planRequired).toBe(false)
    expect(hook.result.current.error).toContain('요금제 상태를 확인')
    expect(mocks.use).not.toHaveBeenCalled()
  })
})

 it.each([['PLAN001', 'Beta 체험을 모두 사용했어요'], ['PLAN002', 'Pro 구독이 필요한 기능이에요']])('preserves structured %s plan title and clears it on close', async (code, title) => {
  mocks.detail.mockRejectedValueOnce(new ServiceResponseError('denied', 403, JSON.stringify({ code })))
  const hook = renderHook(() => useReferenceIdeationPrompt(ideation, vi.fn()), { wrapper })
  await act(() => hook.result.current.start())
  expect(hook.result.current.planRequired).toBe(true)
  expect(hook.result.current.planTitle).toBe(title)
  act(() => hook.result.current.close())
  expect(hook.result.current.planTitle).toBeNull()
})
