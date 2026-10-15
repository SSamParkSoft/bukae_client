import type { ReferenceAnalysisFailure, ReferenceFailure } from '@/lib/types/domain/referenceIntelligence'

const GENERIC_REFERENCE_FAILURE_MESSAGE = '레퍼런스 분석을 완료하지 못했습니다.'

const REFERENCE_FAILURE_MESSAGES: Record<ReferenceFailure | ReferenceAnalysisFailure['code'], string> = {
  INVALID_INPUT: '레퍼런스 영상 링크를 확인해 주세요.',
  UNSUPPORTED_PLATFORM: '지원하지 않는 플랫폼의 레퍼런스입니다.',
  METADATA_UNAVAILABLE: '영상 정보를 확인할 수 없습니다. 다른 영상 링크를 입력해 주세요.',
  DURATION_EXCEEDED: '분석할 수 있는 영상 길이를 초과했습니다.',
  DURATION_CONTRACT_INVALID: '영상 길이를 확인할 수 없습니다. 다른 영상 링크를 입력해 주세요.',
  REFERENCE_DURATION_CONTRACT_INVALID: '영상 길이를 확인할 수 없습니다. 다른 영상 링크를 입력해 주세요.',
  PROVIDER_RATE_LIMITED: '일시적으로 분석 요청이 많습니다. 잠시 후 다시 시도해 주세요.',
  SOURCE_UNAVAILABLE: '원본 영상을 확인할 수 없습니다. 다른 영상 링크를 입력해 주세요.',
  SOURCE_AGE_RESTRICTED: '연령 제한이 있는 영상은 분석할 수 없습니다. 다른 영상 링크를 입력해 주세요.',
  SOURCE_ACCESS_RESTRICTED: '원본 플랫폼에서 접근이 제한된 영상입니다. 공개된 다른 영상 링크를 입력해 주세요.',
  REFERENCE_ANALYSIS_VERSION_UNSUPPORTED: '이전 버전의 분석 결과입니다. 새로 분석해 주세요.',
  ANALYSIS_FAILED: GENERIC_REFERENCE_FAILURE_MESSAGE,
  PERSISTENCE_FAILED: GENERIC_REFERENCE_FAILURE_MESSAGE,
  CLEANUP_FAILED: GENERIC_REFERENCE_FAILURE_MESSAGE,
  EXPIRED: '분석 보관 기간이 만료되었습니다.',
  INTERNAL: GENERIC_REFERENCE_FAILURE_MESSAGE,
}

export function referenceFailureMessage(code: string): string {
  return Object.hasOwn(REFERENCE_FAILURE_MESSAGES, code)
    ? REFERENCE_FAILURE_MESSAGES[code as keyof typeof REFERENCE_FAILURE_MESSAGES]
    : GENERIC_REFERENCE_FAILURE_MESSAGE
}
