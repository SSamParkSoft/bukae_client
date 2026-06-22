import { createAppError, type ResolvedAppError } from '@/lib/errors/appError'
import type { Generation } from '@/lib/types/domain'
import {
  getGenerationFailureMessage,
  getGenerationStatusMessage,
  isGenerationCompleted,
} from './generationState'
import { mapShootingGuideToViewModel } from './mapShootingGuideToViewModel'
import type { ShootingGuideViewModel } from '../types/viewModel'

export interface ShootingGuidePageState {
  pageError: ResolvedAppError | null
  viewModel: ShootingGuideViewModel | null
  isLoading: boolean
  loadingLabel: string
}

export function resolveShootingGuidePageState(params: {
  projectId: string | null
  activeGenerationRequestId: string | null
  briefVersionId: string | null
  storedGenerationRequestId: string | null
  generation: Generation | null
  finalScriptScenesById?: Record<string, string>
  finalOverlayScenesById?: Record<string, string[]>
  startError: ResolvedAppError | null
  timeoutError: ResolvedAppError | null
  pollingError: ResolvedAppError | null
}): ShootingGuidePageState {
  const {
    projectId,
    activeGenerationRequestId,
    briefVersionId,
    storedGenerationRequestId,
    generation,
    finalScriptScenesById,
    finalOverlayScenesById,
    startError,
    timeoutError,
    pollingError,
  } = params
  const shootingGuide = generation && isGenerationCompleted(generation)
    ? generation.shootingGuide
    : null
  const generationFailureMessage = getGenerationFailureMessage(generation)
  const viewModel = shootingGuide
    ? mapShootingGuideToViewModel(shootingGuide, { finalScriptScenesById, finalOverlayScenesById })
    : null
  const pageError = !projectId || (!activeGenerationRequestId && !briefVersionId && !storedGenerationRequestId)
    ? createAppError('invalid_project_state', 'generation_bootstrap')
    : startError ?? timeoutError ?? pollingError

  return {
    pageError,
    viewModel,
    isLoading: !generationFailureMessage && (!shootingGuide || !viewModel),
    loadingLabel: getGenerationStatusMessage(generation),
  }
}
