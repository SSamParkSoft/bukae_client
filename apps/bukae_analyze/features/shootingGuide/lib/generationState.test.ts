import { describe, expect, it } from 'vitest'
import {
  createProjectWorkflow,
  type Generation,
} from '@/lib/types/domain'
import {
  GENERATION_SERVER_FAILURE_MESSAGE,
  GENERATION_GUIDE_CONTRACT_FAILED_CODE,
  GENERATION_GUIDE_CONTRACT_FAILED_DETAIL,
  GENERATION_GUIDE_CONTRACT_FAILED_MESSAGE,
  getGenerationFailureDetail,
  getGenerationFailureMessage,
} from './generationState'
import { resolveShootingGuidePageState } from './shootingGuidePageState'

function createGeneration(overrides: Partial<Generation> = {}): Generation {
  return {
    projectId: 'project-a',
    generationRequestId: 'generation-a',
    briefVersionId: 'brief-a',
    generationStatus: 'FAILED',
    workflow: {
      status: 'failed',
      rawStatus: 'FAILED',
    },
    generationMode: null,
    variantCount: null,
    guideUrl: null,
    scriptUrl: null,
    shootingGuide: null,
    scriptPreview: '',
    qaSurface: null,
    generationQualityReview: null,
    variantBundle: null,
    artifacts: [],
    lastErrorCode: null,
    lastErrorMessage: null,
    failure: null,
    projectStatus: null,
    currentStep: null,
    projectWorkflow: createProjectWorkflow({
      status: null,
      currentStep: null,
    }),
    startedAt: null,
    completedAt: null,
    updatedAt: null,
    ...overrides,
  }
}

describe('generationState', () => {
  it('shows a server failure message instead of raw generation errors', () => {
    const generation = createGeneration({
      lastErrorMessage: '촬영가이드 생성 중 시간 배분이 맞지 않았습니다.',
    })

    expect(getGenerationFailureMessage(generation)).toBe(GENERATION_SERVER_FAILURE_MESSAGE)
  })

  it('maps guide contract failures by error code', () => {
    const generation = createGeneration({
      failure: {
        summary: '촬영가이드 생성 중 시간 배분이 맞지 않았습니다.',
        message: null,
        retryable: false,
        code: GENERATION_GUIDE_CONTRACT_FAILED_CODE,
      },
    })

    expect(getGenerationFailureMessage(generation)).toBe(GENERATION_GUIDE_CONTRACT_FAILED_MESSAGE)
    expect(getGenerationFailureDetail(generation)).toBe(GENERATION_GUIDE_CONTRACT_FAILED_DETAIL)
  })

  it('stops the shooting guide loading state when generation failed', () => {
    const state = resolveShootingGuidePageState({
      projectId: 'project-a',
      activeGenerationRequestId: 'generation-a',
      briefVersionId: 'brief-a',
      storedGenerationRequestId: null,
      generation: createGeneration(),
      startError: null,
      timeoutError: null,
      pollingError: null,
    })

    expect(state.pageError).toBeNull()
    expect(state.viewModel).toBeNull()
    expect(state.isLoading).toBe(false)
  })
})
