// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AnalysisHandoffStart } from './AnalysisHandoffStart'

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  preflight: vi.fn(),
  createProject: vi.fn(),
  submitBenchmark: vi.fn(),
  invalidateCreditSummary: vi.fn(),
  getHandoff: vi.fn(),
  clearHandoff: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace }),
}))
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({}),
}))
vi.mock('@/lib/analytics/vercelEvents', () => ({ trackVercelEvent: vi.fn() }))
vi.mock('@/lib/monitoring/clientOperationalReporter', () => ({
  reportOperationalError: () => ({ userMessage: '요청을 처리하지 못했습니다.' }),
}))
vi.mock('@/lib/monitoring/operationalError', () => ({
  createOperationalTraceId: () => 'trace-test',
}))
vi.mock('@/lib/services/creditQuery', () => ({
  invalidateCreditSummary: mocks.invalidateCreditSummary,
}))
vi.mock('@/lib/services/projects', () => ({
  createProject: mocks.createProject,
  submitBenchmark: mocks.submitBenchmark,
}))
vi.mock('@/lib/storage/analysisHandoffStorage', () => ({
  getAnalysisHandoff: mocks.getHandoff,
  clearAnalysisHandoff: mocks.clearHandoff,
}))
vi.mock('../lib/getAnalysisCreditPreflight', () => ({
  getAnalysisCreditPreflight: mocks.preflight,
}))

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getHandoff.mockReturnValue({
    sourceUrl: 'https://www.youtube.com/shorts/test',
    createdAt: 1,
  })
  mocks.invalidateCreditSummary.mockResolvedValue(undefined)
})

afterEach(cleanup)

describe('AnalysisHandoffStart', () => {
  it('uses the shared credit error gate without creating a project', async () => {
    mocks.preflight.mockResolvedValue({ canStart: false })
    render(createElement(AnalysisHandoffStart, { handoffId: 'analysis-low-credit' }))

    expect(await screen.findByRole('dialog', { name: '크레딧이 부족해요' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull()
    expect(mocks.createProject).not.toHaveBeenCalled()
  })

  it('keeps the existing retry action for non-credit failures', async () => {
    mocks.preflight.mockRejectedValue(new TypeError('Failed to fetch'))
    render(createElement(AnalysisHandoffStart, { handoffId: 'analysis-network-error' }))

    expect(await screen.findByRole('button', { name: '다시 시도' })).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
