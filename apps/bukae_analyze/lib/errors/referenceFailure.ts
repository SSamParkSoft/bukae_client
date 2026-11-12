const RETRYABLE_FAILURE_CODES = new Set([
  'KOREAN_NARRATIVE_REQUIRED',
  'MODEL_OUTPUT_INVALID',
  'PROVIDER_TEMPORARY_ERROR',
  'PROVIDER_RATE_LIMITED',
])

/** Public retryable is advisory; unknown and nonterminal failures never enable a new POST. */
export function canReanalyzeFailure(status: string, failure: { code: string; retryable: boolean } | null | undefined): boolean {
  return status === 'FAILED' && failure?.retryable === true && RETRYABLE_FAILURE_CODES.has(failure.code)
}

export function referenceFailurePresentation(code: string, kind: 'analysis' | 'ideation' = 'analysis'): { title: string; description: string } {
  const action = kind === 'ideation' ? '기획' : '분석'
  const input = kind === 'ideation' ? '동일한 두 레퍼런스로 다시 기획할 수 있어요.' : '같은 영상으로 다시 분석할 수 있어요.'
  switch (code) {
    case 'KOREAN_NARRATIVE_REQUIRED': return { title: `${action} 결과를 완성하지 못했어요`, description: `한국어 ${action} 결과를 만들지 못했어요. ${input}` }
    case 'MODEL_OUTPUT_INVALID': return { title: `${action} 결과를 완성하지 못했어요`, description: `${action} 결과가 필요한 형식을 갖추지 못했어요. ${input}` }
    case 'PROVIDER_TEMPORARY_ERROR': return { title: `${action}을 완료하지 못했어요`, description: `${action} 중 일시적인 연결 문제가 발생했어요. 잠시 후 ${input}` }
    case 'PROVIDER_RATE_LIMITED': return { title: `${action} 요청이 잠시 몰렸어요`, description: `잠시 후 ${input}` }
    case 'SOURCE_AGE_RESTRICTED': return { title: '연령 제한이 있는 영상이에요', description: '연령 제한이 없는 공개 영상 링크를 사용해 주세요.' }
    case 'SOURCE_ACCESS_RESTRICTED': return { title: '원본 영상에 접근할 수 없어요', description: '비공개이거나 접근이 제한된 영상이에요. 공개된 다른 영상 링크를 사용해 주세요.' }
    case 'SOURCE_UNAVAILABLE': return { title: '원본 영상을 확인할 수 없어요', description: '현재 원본 영상을 가져올 수 없어요. 원본 링크와 공개 상태를 확인해 주세요.' }
    case 'METADATA_UNAVAILABLE': return { title: '영상 정보를 확인할 수 없어요', description: '원본 링크와 영상의 공개 상태를 확인해 주세요.' }
    case 'DURATION_EXCEEDED': return { title: '분석할 수 있는 영상 길이를 넘었어요', description: '현재 지원하는 길이의 영상 링크를 사용해 주세요.' }
    case 'DURATION_CONTRACT_INVALID':
    case 'REFERENCE_DURATION_CONTRACT_INVALID': return { title: '영상 길이를 확인할 수 없어요', description: '다른 영상 링크를 사용해 주세요.' }
    case 'INVALID_INPUT':
    case 'UNSUPPORTED_PLATFORM': return { title: '영상 링크를 확인해 주세요', description: '올바른 지원 플랫폼 링크를 사용해 주세요.' }
    case 'EXPIRED': return { title: '보관 기간이 지난 결과예요', description: '보관 기간이 만료되어 이 결과를 확인할 수 없어요.' }
    case 'REFERENCE_ANALYSIS_VERSION_UNSUPPORTED': return { title: '이 결과를 표시할 수 없어요', description: '현재 화면에서 지원하지 않는 결과 형식이에요.' }
    default: return { title: '작업을 완료하지 못했어요', description: '요청을 처리하는 중 문제가 발생했어요. 목록에서 작업 상태를 확인해 주세요.' }
  }
}

export function referenceFailureMessage(code: string): string {
  return referenceFailurePresentation(code).description
}
