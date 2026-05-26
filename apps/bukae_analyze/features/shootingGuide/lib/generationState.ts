import {
  isGenerationWorkflowCompleted,
  isGenerationWorkflowFailed,
  type Generation,
} from '@/lib/types/domain'

export const GENERATION_SERVER_FAILURE_MESSAGE =
  '서버에서 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'
export const GENERATION_GUIDE_CONTRACT_FAILED_CODE = 'generation_guide_contract_failed'
export const GENERATION_GUIDE_CONTRACT_FAILED_MESSAGE =
  '예상치 못한 오류가 발생했습니다. 다시 시작해주세요🥲.'
export const GENERATION_GUIDE_CONTRACT_FAILED_DETAIL = '-llm 오류'

export function isGenerationCompleted(generation: Generation | null): boolean {
  return isGenerationWorkflowCompleted(generation)
}

export function getGenerationFailureMessage(generation: Generation | null): string | null {
  if (!generation) return null
  if (
    !generation.failure &&
    !isGenerationWorkflowFailed(generation) &&
    !generation.lastErrorCode &&
    !generation.lastErrorMessage
  ) {
    return null
  }

  if (getGenerationFailureCode(generation) === GENERATION_GUIDE_CONTRACT_FAILED_CODE) {
    return GENERATION_GUIDE_CONTRACT_FAILED_MESSAGE
  }

  return GENERATION_SERVER_FAILURE_MESSAGE
}

export function getGenerationFailureCode(generation: Generation | null): string | null {
  return generation?.failure?.code ?? generation?.lastErrorCode ?? null
}

export function getGenerationFailureDetail(generation: Generation | null): string | null {
  if (getGenerationFailureCode(generation) === GENERATION_GUIDE_CONTRACT_FAILED_CODE) {
    return GENERATION_GUIDE_CONTRACT_FAILED_DETAIL
  }

  return null
}

export function getGenerationStatusMessage(generation: Generation | null): string {
  switch (generation?.workflow.status) {
    case 'generatingGuide':
      return '촬영가이드를 생성 중입니다.'
    case 'generatingScript':
      return '스크립트를 생성 중입니다.'
    case 'reviewing':
      return '생성 결과를 검토 중입니다.'
    case 'preparing':
    default:
      return '촬영가이드와 스크립트 생성을 준비 중입니다.'
  }
}
