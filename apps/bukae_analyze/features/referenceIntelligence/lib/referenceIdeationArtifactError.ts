import { ServiceResponseError } from '@/lib/services/apiError'
import type { ReferenceIdeationArtifactType } from '@/lib/types/domain/referenceIdeation'

const messages: Record<string, string> = {
  COMMON_IDEMPOTENCY_KEY_REQUIRED: '요청 정보를 확인하지 못했습니다. 다시 시도해주세요.',
  C001: '요청 정보가 올바르지 않습니다.',
  A001: '로그인이 필요합니다. 다시 로그인해주세요.',
  A003: '이 분석에 접근할 수 없습니다.',
  U001: '계정 정보를 확인할 수 없습니다. 다시 로그인해주세요.',
  REFERENCE_IDEATION_NOT_FOUND: '사용할 수 있는 기획 인사이트를 찾지 못했습니다.',
  REFERENCE_IDEATION_RESULT_UNAVAILABLE: '완료된 기획 인사이트 결과를 사용할 수 없습니다.',
  PLAN001: 'Beta 체험을 모두 사용했습니다.',
  PLAN002: 'Pro 구독이 필요한 기능입니다.',
  PLAN003: '요금제 상태를 확인하고 있습니다. 잠시 후 다시 시도해주세요.',
  PLAN004: '요청 상태를 확인해 주세요. 목록에서 작업 상태를 확인할 수 있어요.',
}

export function getReferenceIdeationArtifactErrorMessage(error: unknown, preparing: boolean, artifactType: ReferenceIdeationArtifactType = 'PROMPT'): string {
  if (error instanceof ServiceResponseError) {
    try {
      const body: unknown = JSON.parse(error.body)
      if (body && typeof body === 'object' && 'code' in body && typeof body.code === 'string' && messages[body.code]) return messages[body.code]
    } catch { /* Non-JSON errors use the phase-specific message below. */ }
    if (preparing && error.status === 404) return '원본 분석을 찾을 수 없습니다. 삭제되었거나 접근할 수 없는 영상입니다.'
  }
  return preparing
    ? `원본 분석을 불러오거나 ${artifactType === 'REPORT' ? 'PDF' : '프롬프트'}를 준비하지 못했습니다. 다시 시도해주세요.`
    : '사용 기록을 확인하지 못했습니다. 다시 시도하면 동일한 요청으로 상태를 확인합니다.'
}
