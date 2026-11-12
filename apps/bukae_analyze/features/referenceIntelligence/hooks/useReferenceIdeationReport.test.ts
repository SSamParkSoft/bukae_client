// @vitest-environment jsdom

import { createElement, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import fixture from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-completed.json'
import { ServiceResponseError } from '@/lib/services/apiError'
import type { ReferenceIdeation } from '@/lib/types/domain/referenceIdeation'

const mocks = vi.hoisted(() => ({ detail: vi.fn(), use: vi.fn(), sources: vi.fn(), build: vi.fn(), blob: vi.fn() }))
vi.mock('@/lib/services/referenceIdeation', () => ({ getReferenceIdeation: mocks.detail, recordReferenceIdeationArtifactUse: mocks.use }))
vi.mock('@/lib/services/referenceIdeationPrompt', () => ({ getReferenceIdeationPromptSources: mocks.sources }))
vi.mock('../lib/referenceIdeationReport', () => ({ buildReferenceIdeationReport: mocks.build }))
vi.mock('../lib/referenceIdeationReportPdf', () => ({ createReferenceIdeationReportBlob: mocks.blob }))
vi.mock('@/store/useAuthStore', () => ({ useAuthStore: Object.assign(
  (selector: (state: { user: { id: string } }) => unknown) => selector({ user: { id: 'owner-a' } }),
  { getState: () => ({ user: { id: 'owner-a' } }) },
) }))

import { useReferenceIdeationReport } from './useReferenceIdeationReport'

const ideation = fixture as ReferenceIdeation
const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client: new QueryClient() }, children)

beforeEach(() => {
  vi.clearAllMocks()
  mocks.detail.mockResolvedValue({ ...ideation, reportAvailable: false })
  mocks.use.mockResolvedValue({ commonAnalysisId: ideation.referenceIdeationId, artifactType: 'REPORT', allowed: true })
  mocks.sources.mockResolvedValue([])
  mocks.build.mockReturnValue({ title: 'report' })
  mocks.blob.mockResolvedValue(new Blob(['pdf'], { type: 'application/pdf' }))
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:report'), revokeObjectURL: vi.fn() }))
  vi.spyOn(window, 'open').mockReturnValue(null)
})
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('useReferenceIdeationReport', () => {
  it('records use and refreshes availability before exposing the PDF', async () => {
    mocks.detail.mockResolvedValue({ ...ideation, reportAvailable: true })
    const refresh = vi.fn().mockResolvedValue({ ...ideation, reportAvailable: true })
    const hook = renderHook(() => useReferenceIdeationReport(ideation, refresh), { wrapper })
    await act(() => hook.result.current.start())
    await waitFor(() => expect(hook.result.current.phase).toBe('ready'))
    expect(mocks.use).toHaveBeenCalledWith(ideation.referenceIdeationId, 'REPORT', expect.any(String))
    expect(refresh).toHaveBeenCalledOnce()
    expect(hook.result.current.objectUrl).toBe('blob:report')
  })

  it('reuses the action key when availability refresh fails after use was recorded', async () => {
    mocks.detail.mockResolvedValue({ ...ideation, reportAvailable: true })
    const refresh = vi.fn()
      .mockRejectedValueOnce(new Error('refresh failed'))
      .mockResolvedValueOnce({ ...ideation, reportAvailable: true })
    const hook = renderHook(() => useReferenceIdeationReport(ideation, refresh), { wrapper })

    await act(() => hook.result.current.start())
    expect(hook.result.current.retryStep).toBe('use')
    await act(() => hook.result.current.retry())
    await waitFor(() => expect(hook.result.current.phase).toBe('ready'))

    expect(mocks.use).toHaveBeenCalledTimes(2)
    expect(mocks.use.mock.calls[0]?.[2]).toBe(mocks.use.mock.calls[1]?.[2])
  })

  it('shows Pro guidance without recording use when report availability denies it', async () => {
    const hook = renderHook(() => useReferenceIdeationReport(ideation, vi.fn()), { wrapper })

    await act(() => hook.result.current.start())

    expect(hook.result.current.phase).toBe('error')
    expect(hook.result.current.planRequired).toBe(true)
    expect(hook.result.current.error).toBe('Pro 구독이 필요한 기능입니다.')
    expect(mocks.use).not.toHaveBeenCalled()
  })

  it('keeps recovery guidance without a Pro CTA or artifact use', async () => {
    const hook = renderHook(() => useReferenceIdeationReport(ideation, vi.fn(), 'RECOVERY_PENDING'), { wrapper })

    await act(() => hook.result.current.start())

    expect(hook.result.current.phase).toBe('error')
    expect(hook.result.current.planRequired).toBe(false)
    expect(hook.result.current.error).toContain('요금제 상태를 확인')
    expect(mocks.use).not.toHaveBeenCalled()
  })
})

 it.each([['PLAN001', 'Beta 체험을 모두 사용했어요'], ['PLAN002', 'Pro 구독이 필요한 기능이에요']])('preserves structured %s plan title and clears it on close', async (code, title) => {
  mocks.detail.mockRejectedValueOnce(new ServiceResponseError('denied', 403, JSON.stringify({ code })))
  const hook = renderHook(() => useReferenceIdeationReport(ideation, vi.fn()), { wrapper })
  await act(() => hook.result.current.start())
  expect(hook.result.current.planRequired).toBe(true)
  expect(hook.result.current.planTitle).toBe(title)
  act(() => hook.result.current.close())
  expect(hook.result.current.planTitle).toBeNull()
})
