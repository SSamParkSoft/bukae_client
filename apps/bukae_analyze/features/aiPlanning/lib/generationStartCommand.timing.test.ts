import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ensureGenerationStarted } from './generationStartCommand'

const mocks = vi.hoisted(() => ({
  trackVercelEvent: vi.fn(),
  startGenerationFromCommand: vi.fn(),
  getStoredGenerationRequestId: vi.fn(),
  resolveProjectPlatformType: vi.fn(),
  storeGenerationRequestId: vi.fn(),
  markWorkflowStepCompleted: vi.fn(),
}))

vi.mock('@/lib/analytics/vercelEvents', () => ({
  trackVercelEvent: mocks.trackVercelEvent,
}))

vi.mock('@/lib/services/generations', () => ({
  startGenerationFromCommand: mocks.startGenerationFromCommand,
}))

vi.mock('@/lib/services/projectPlatform', () => ({
  resolveProjectPlatformType: mocks.resolveProjectPlatformType,
}))

vi.mock('@/lib/storage/generationRequestStorage', () => ({
  getStoredGenerationRequestId: mocks.getStoredGenerationRequestId,
  storeGenerationRequestId: mocks.storeGenerationRequestId,
}))

vi.mock('@/lib/storage/workflowStepCompletionStorage', () => ({
  markWorkflowStepCompleted: mocks.markWorkflowStepCompleted,
}))

describe('ensureGenerationStarted call timing', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.resolveProjectPlatformType.mockResolvedValue('YOUTUBE')
  })

  it('reuses stored generation before starting a new generation', async () => {
    mocks.getStoredGenerationRequestId.mockReturnValue('stored-generation-id')

    await expect(ensureGenerationStarted({
      projectId: 'project-a',
      briefVersionId: 'brief-version-id',
      traceId: 'trace-id',
    })).resolves.toBe('stored-generation-id')

    expect(mocks.getStoredGenerationRequestId).toHaveBeenCalledWith(
      'project-a',
      'brief-version-id'
    )
    expect(mocks.startGenerationFromCommand).not.toHaveBeenCalled()
    expect(mocks.storeGenerationRequestId).not.toHaveBeenCalled()
    expect(mocks.markWorkflowStepCompleted).not.toHaveBeenCalled()
    expect(mocks.trackVercelEvent).not.toHaveBeenCalled()
  })

  it('starts, stores, marks, and tracks generation after storage miss', async () => {
    mocks.getStoredGenerationRequestId.mockReturnValue(null)
    mocks.startGenerationFromCommand.mockResolvedValue({
      generationRequestId: 'new-generation-id',
    })

    await expect(ensureGenerationStarted({
      projectId: 'project-a',
      briefVersionId: 'brief-version-id',
      traceId: 'trace-id',
    })).resolves.toBe('new-generation-id')

    expect(mocks.startGenerationFromCommand).toHaveBeenCalledWith('project-a', {
      briefVersionId: 'brief-version-id',
      platformType: 'YOUTUBE',
      generationMode: 'single',
      variantCount: 1,
    })
    expect(mocks.storeGenerationRequestId).toHaveBeenCalledWith(
      'project-a',
      'new-generation-id',
      'brief-version-id'
    )
    expect(mocks.markWorkflowStepCompleted).toHaveBeenCalledWith('project-a', 'generation')
    expect(mocks.trackVercelEvent).toHaveBeenCalledWith('generation_started', {
      projectId: 'project-a',
      source: 'follow_up_finalize',
      feature: 'generation',
      checkPoint: 'generation_start',
      flow: 'shooting_guide',
      step: 'shooting_guide_generation',
      traceId: 'trace-id',
      mode: 'single',
    })

    expect(mocks.getStoredGenerationRequestId.mock.invocationCallOrder[0])
      .toBeLessThan(mocks.startGenerationFromCommand.mock.invocationCallOrder[0])
    expect(mocks.startGenerationFromCommand.mock.invocationCallOrder[0])
      .toBeLessThan(mocks.storeGenerationRequestId.mock.invocationCallOrder[0])
    expect(mocks.storeGenerationRequestId.mock.invocationCallOrder[0])
      .toBeLessThan(mocks.markWorkflowStepCompleted.mock.invocationCallOrder[0])
    expect(mocks.markWorkflowStepCompleted.mock.invocationCallOrder[0])
      .toBeLessThan(mocks.trackVercelEvent.mock.invocationCallOrder[0])
  })

  it('stops when the authoritative project platform snapshot is missing', async () => {
    mocks.getStoredGenerationRequestId.mockReturnValue(null)
    mocks.resolveProjectPlatformType.mockRejectedValue(new Error('생성 플랫폼 정보가 없습니다.'))

    await expect(ensureGenerationStarted({
      projectId: 'project-a',
      briefVersionId: 'brief-version-id',
      traceId: 'trace-id',
    })).rejects.toThrow('생성 플랫폼 정보가 없습니다.')

    expect(mocks.startGenerationFromCommand).not.toHaveBeenCalled()
  })
})
