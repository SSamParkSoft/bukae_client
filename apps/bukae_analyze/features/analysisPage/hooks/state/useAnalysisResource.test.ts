// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AnalysisSnapshot, ProjectPollingState } from '@/lib/types/domain'
import type { AnalysisResourceSnapshotState } from '@/lib/utils/analysisResource'
import { useAnalysisResource } from './useAnalysisResource'

const mocks = vi.hoisted(() => ({
  getBenchmarkAnalysis: vi.fn(),
  getProjectPollingState: vi.fn(),
  invalidateCreditCaches: vi.fn(),
  createAnalysisResourceSnapshot: vi.fn(),
}))

vi.mock('@/lib/services/benchmarkAnalysis', () => ({
  getBenchmarkAnalysis: mocks.getBenchmarkAnalysis,
}))

vi.mock('@/lib/services/projects', () => ({
  getProjectPollingState: mocks.getProjectPollingState,
}))

vi.mock('@/lib/services/creditQuery', () => ({
  invalidateCreditCaches: mocks.invalidateCreditCaches,
}))

vi.mock('@/lib/analytics/vercelEvents', () => ({
  trackVercelEvent: vi.fn(),
}))

vi.mock('@/lib/monitoring/clientOperationalReporter', () => ({
  reportOperationalError: vi.fn(),
}))

vi.mock('@/lib/monitoring/operationalError', () => ({
  createOperationalErrorDiagnostic: vi.fn(),
  createOperationalTraceId: vi.fn(() => 'trace-test'),
}))

vi.mock('@/lib/utils/analysisResource', async () => {
  const actual = await vi.importActual<typeof import('@/lib/utils/analysisResource')>(
    '@/lib/utils/analysisResource'
  )

  return {
    ...actual,
    createAnalysisResourceSnapshot: mocks.createAnalysisResourceSnapshot,
  }
})

const terminalSnapshot: AnalysisResourceSnapshotState = {
  benchmarkAnalysisId: null,
  projectStatus: 'FAILED',
  platformType: null,
  submissionStatus: 'FAILED',
  analysisStatus: 'FAILED',
  result: null,
  progress: null,
  errorMessage: null,
  appError: null,
  isCompleted: false,
  isProjectFailed: false,
}

const projectPollingState = {
  projectStatus: 'FAILED',
  currentStep: null,
  platformType: null,
  workflow: {
    step: 'unknown',
    status: 'failed',
    rawStep: null,
    rawStatus: 'FAILED',
  },
  activeBriefVersionId: null,
  lastSummary: null,
  errorMessage: null,
} satisfies ProjectPollingState

const analysisSnapshot = {
  benchmarkAnalysisId: null,
  polling: {
    submissionStatus: 'FAILED',
    analysisStatus: 'FAILED',
    projectStatus: 'FAILED',
    currentStep: null,
    readyForCategorySelection: false,
    errorMessage: null,
    hasResult: false,
    progress: null,
  },
  result: null,
} satisfies AnalysisSnapshot

function wrapper(queryClient: QueryClient) {
  return function TestQueryProvider({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: queryClient }, children)
  }
}

async function flushPromises() {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

describe('useAnalysisResource terminal credit reconciliation', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    mocks.getProjectPollingState.mockResolvedValue(projectPollingState)
    mocks.getBenchmarkAnalysis.mockResolvedValue(analysisSnapshot)
    mocks.invalidateCreditCaches.mockResolvedValue(undefined)
    mocks.createAnalysisResourceSnapshot.mockReturnValue(terminalSnapshot)
  })

  afterEach(() => {
    cleanup()
    window.localStorage.clear()
    vi.useRealTimers()
  })

  it('invalidates both credit caches only once for repeated terminal snapshots', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    renderHook(() => useAnalysisResource('project-a'), {
      wrapper: wrapper(queryClient),
    })

    await flushPromises()
    expect(mocks.invalidateCreditCaches).toHaveBeenCalledTimes(1)
    expect(mocks.invalidateCreditCaches).toHaveBeenCalledWith(queryClient)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2500)
    })

    expect(mocks.createAnalysisResourceSnapshot).toHaveBeenCalledTimes(2)
    expect(mocks.invalidateCreditCaches).toHaveBeenCalledTimes(1)
  })

  it('hydrates the authoritative project platform snapshot over stale local storage', async () => {
    window.localStorage.setItem('bukae_analyze:project-platform:project-a', 'TIKTOK')
    mocks.getProjectPollingState.mockResolvedValue({
      ...projectPollingState,
      platformType: 'YOUTUBE',
    })
    mocks.createAnalysisResourceSnapshot.mockReturnValue({
      ...terminalSnapshot,
      platformType: 'YOUTUBE',
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    renderHook(() => useAnalysisResource('project-a'), {
      wrapper: wrapper(queryClient),
    })

    await flushPromises()
    expect(window.localStorage.getItem('bukae_analyze:project-platform:project-a')).toBe('YOUTUBE')
  })
})
