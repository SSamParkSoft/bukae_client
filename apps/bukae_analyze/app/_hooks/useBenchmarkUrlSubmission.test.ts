// @vitest-environment jsdom

import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChangeEvent, FormEvent } from 'react'
import { useBenchmarkUrlSubmission } from './useBenchmarkUrlSubmission'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  preflight: vi.fn(),
  createHandoff: vi.fn(),
  reportOperationalError: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
}))
vi.mock('@/features/analysisPage/lib/getAnalysisCreditPreflight', () => ({
  getAnalysisCreditPreflight: mocks.preflight,
}))
vi.mock('@/lib/storage/analysisHandoffStorage', () => ({
  createAnalysisHandoff: mocks.createHandoff,
}))
vi.mock('@/lib/monitoring/clientOperationalReporter', () => ({
  reportOperationalError: mocks.reportOperationalError,
}))
vi.mock('@/lib/monitoring/operationalError', () => ({
  createOperationalTraceId: () => 'trace-test',
}))

function changeUrl(value: string): ChangeEvent<HTMLInputElement> {
  return { target: { value } } as ChangeEvent<HTMLInputElement>
}

function submitEvent(): FormEvent<HTMLFormElement> {
  return { preventDefault: vi.fn() } as unknown as FormEvent<HTMLFormElement>
}

async function submitBenchmarkUrl(result: { current: ReturnType<typeof useBenchmarkUrlSubmission> }) {
  act(() => {
    result.current.changeBenchmarkUrl(changeUrl('https://www.youtube.com/shorts/test'))
  })
  await act(async () => {
    await result.current.submitBenchmarkUrl(submitEvent())
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.reportOperationalError.mockReturnValue({ userMessage: '요청을 처리하지 못했습니다.' })
  mocks.createHandoff.mockReturnValue('handoff-test')
})

afterEach(cleanup)

describe('useBenchmarkUrlSubmission', () => {
  it('keeps the home route and skips handoff creation when credit is insufficient', async () => {
    mocks.preflight.mockResolvedValue({ canStart: false })
    const { result } = renderHook(() => useBenchmarkUrlSubmission())

    await submitBenchmarkUrl(result)

    expect(result.current.submissionError?.kind).toBe('insufficient_credit')
    expect(result.current.isSubmitting).toBe(false)
    expect(mocks.createHandoff).not.toHaveBeenCalled()
    expect(mocks.push).not.toHaveBeenCalled()

    act(() => {
      result.current.dismissSubmissionError()
    })
    expect(result.current.submissionError).toBeNull()
  })

  it('keeps the existing handoff and analysis routing after a successful preflight', async () => {
    mocks.preflight.mockResolvedValue({ canStart: true })
    const { result } = renderHook(() => useBenchmarkUrlSubmission())

    await submitBenchmarkUrl(result)

    expect(mocks.createHandoff).toHaveBeenCalledWith('https://www.youtube.com/shorts/test', 'YOUTUBE')
    expect(mocks.push).toHaveBeenCalledWith('/analysis?handoff=handoff-test')
    expect(mocks.preflight.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.createHandoff.mock.invocationCallOrder[0]
    )
    expect(result.current.submissionError).toBeNull()
  })

  it('keeps non-credit preflight failures in the existing form error path', async () => {
    mocks.preflight.mockRejectedValue(new TypeError('Failed to fetch'))
    const { result } = renderHook(() => useBenchmarkUrlSubmission())

    await submitBenchmarkUrl(result)

    expect(result.current.submissionError?.kind).toBe('network_error')
    expect(result.current.submitError).toBe('요청을 처리하지 못했습니다.')
    expect(mocks.createHandoff).not.toHaveBeenCalled()
    expect(mocks.push).not.toHaveBeenCalled()
  })
})
