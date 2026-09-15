// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ServiceResponseError } from '@/lib/services/apiError'
import { AnalysisHandoffStart } from './AnalysisHandoffStart'

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  createProject: vi.fn(),
  submitBenchmark: vi.fn(),
  invalidateUserPlan: vi.fn(),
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
vi.mock('@/lib/services/planQuery', () => ({
  invalidateUserPlan: mocks.invalidateUserPlan,
}))
vi.mock('@/lib/services/projects', () => ({
  createProject: mocks.createProject,
  submitBenchmark: mocks.submitBenchmark,
}))
vi.mock('@/lib/storage/analysisHandoffStorage', () => ({
  getAnalysisHandoff: mocks.getHandoff,
  clearAnalysisHandoff: mocks.clearHandoff,
}))
beforeEach(() => {
  vi.clearAllMocks()
  mocks.getHandoff.mockReturnValue({
    sourceUrl: 'https://www.youtube.com/shorts/test',
    createdAt: 1,
  })
  mocks.invalidateUserPlan.mockResolvedValue(undefined)
})

afterEach(cleanup)

describe('AnalysisHandoffStart', () => {
  it('uses the shared plan error gate when project creation requires Pro', async () => {
    mocks.createProject.mockRejectedValue(new ServiceResponseError('create', 403, JSON.stringify({ code: 'PLAN002' })))
    render(createElement(AnalysisHandoffStart, { handoffId: 'analysis-pro-required' }))

    expect(await screen.findByRole('dialog', { name: 'Pro 구독이 필요한 기능입니다' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull()
    expect(mocks.createProject).toHaveBeenCalled()
  })

  it('keeps the existing retry action for non-plan failures', async () => {
    mocks.createProject.mockRejectedValue(new TypeError('Failed to fetch'))
    render(createElement(AnalysisHandoffStart, { handoffId: 'analysis-network-error' }))

    expect(await screen.findByRole('button', { name: '다시 시도' })).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
