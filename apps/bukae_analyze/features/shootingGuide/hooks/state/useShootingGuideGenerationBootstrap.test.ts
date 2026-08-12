// @vitest-environment jsdom

import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useShootingGuideGenerationBootstrap } from './useShootingGuideGenerationBootstrap'

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  resolveProjectPlatformType: vi.fn(),
  startGenerationFromCommand: vi.fn(),
  getStoredGenerationRequestId: vi.fn(),
  storeGenerationRequestId: vi.fn(),
  getStoredReferenceTemplateDraft: vi.fn(),
  buildReferenceTemplateGenerationPayload: vi.fn(),
  markWorkflowStepCompleted: vi.fn(),
  invalidateCreditSummary: vi.fn(),
  trackVercelEvent: vi.fn(),
  createOperationalTraceId: vi.fn(),
  reportOperationalError: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace }),
}))

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({}),
}))

vi.mock('@/lib/analytics/vercelEvents', () => ({
  trackVercelEvent: mocks.trackVercelEvent,
}))

vi.mock('@/lib/errors/appError', () => ({
  resolveAppError: vi.fn(() => ({ kind: 'unknown', message: '알 수 없는 오류' })),
}))

vi.mock('@/lib/monitoring/clientOperationalReporter', () => ({
  reportOperationalError: mocks.reportOperationalError,
}))

vi.mock('@/lib/monitoring/operationalError', () => ({
  createOperationalTraceId: mocks.createOperationalTraceId,
}))

vi.mock('@/lib/services/creditQuery', () => ({
  invalidateCreditSummary: mocks.invalidateCreditSummary,
}))

vi.mock('@/lib/services/generations', () => ({
  startGenerationFromCommand: mocks.startGenerationFromCommand,
}))

vi.mock('@/lib/services/projectPlatform', () => ({
  resolveProjectPlatformType: mocks.resolveProjectPlatformType,
}))

vi.mock('@/features/analyzeWorkflow/lib/analyzeWorkflowSteps', () => ({
  buildAnalyzeWorkflowStepPath: (path: string, params: { projectId: string; generationRequestId: string }) =>
    `${path}?projectId=${params.projectId}&generationRequestId=${params.generationRequestId}`,
}))

vi.mock('@/lib/storage/generationRequestStorage', () => ({
  getStoredGenerationRequestId: mocks.getStoredGenerationRequestId,
  storeGenerationRequestId: mocks.storeGenerationRequestId,
}))

vi.mock('@/lib/storage/referenceTemplateStorage', () => ({
  getStoredReferenceTemplateDraft: mocks.getStoredReferenceTemplateDraft,
  buildReferenceTemplateGenerationPayload: mocks.buildReferenceTemplateGenerationPayload,
}))

vi.mock('@/lib/storage/workflowStepCompletionStorage', () => ({
  markWorkflowStepCompleted: mocks.markWorkflowStepCompleted,
}))

describe('useShootingGuideGenerationBootstrap', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getStoredGenerationRequestId.mockReturnValue(null)
    mocks.resolveProjectPlatformType.mockResolvedValue('INSTAGRAM')
    mocks.getStoredReferenceTemplateDraft.mockReturnValue(null)
    mocks.buildReferenceTemplateGenerationPayload.mockReturnValue(null)
    mocks.startGenerationFromCommand.mockResolvedValue({
      generationRequestId: 'generation-a',
      briefVersionId: 'brief-a',
    })
    mocks.createOperationalTraceId.mockReturnValue('trace-a')
    mocks.invalidateCreditSummary.mockResolvedValue(undefined)
  })

  it('resolves the authoritative platform before direct-resume generation', async () => {
    renderHook(() => useShootingGuideGenerationBootstrap({
      projectId: 'project-a',
      briefVersionId: 'brief-a',
      generationRequestId: null,
      initialGeneration: null,
    }))

    await waitFor(() => expect(mocks.startGenerationFromCommand).toHaveBeenCalledWith(
      'project-a',
      {
        briefVersionId: 'brief-a',
        platformType: 'INSTAGRAM',
        generationMode: 'single',
        variantCount: 1,
      }
    ))

    expect(mocks.resolveProjectPlatformType).toHaveBeenCalledWith('project-a')
    expect(mocks.resolveProjectPlatformType.mock.invocationCallOrder[0])
      .toBeLessThan(mocks.startGenerationFromCommand.mock.invocationCallOrder[0])
  })

  it('does not invoke legacy brief bootstrap for a direct generation URL', async () => {
    renderHook(() => useShootingGuideGenerationBootstrap({
      projectId: 'project-a',
      briefVersionId: 'brief-a',
      generationRequestId: 'generation-a',
      initialGeneration: null,
      isDirectGenerationMode: true,
    }))

    await waitFor(() => expect(mocks.startGenerationFromCommand).not.toHaveBeenCalled())
    expect(mocks.resolveProjectPlatformType).not.toHaveBeenCalled()
    expect(mocks.replace).not.toHaveBeenCalled()
  })
})
