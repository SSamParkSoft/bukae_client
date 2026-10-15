import { describe, expect, it } from 'vitest'
import basicFailed from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-failed.json'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import commonResponse from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/get-response-completed.json'
import { CommonReferenceStatusResponseSchema, ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { referenceFailureMessage } from '@/lib/errors/referenceFailure'
import { mapCommonReferenceResult, mapReferenceAnalysis } from './referenceIntelligenceMapper'

describe('reference intelligence mappers', () => {
  it('falls back safely for unknown future failure codes', () => {
    expect(referenceFailureMessage('FUTURE_PROVIDER_ERROR')).toBe('레퍼런스 분석을 완료하지 못했습니다.')
    expect(referenceFailureMessage('toString')).toBe('레퍼런스 분석을 완료하지 못했습니다.')
  })

  it('copies v3 integrated interpretation and evidence', () => {
    const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
    const mapped = mapReferenceAnalysis(response)
    expect(mapped.result!.frameworkStages[0]).toMatchObject({
      integratedInterpretation: response.result!.frameworkStages[0]!.integratedInterpretation,
      videoEvidence: response.result!.frameworkStages[0]!.videoEvidence,
    })
  })

  it.each([
    ['SOURCE_AGE_RESTRICTED', '연령 제한이 있는 영상은 분석할 수 없습니다. 다른 영상 링크를 입력해 주세요.'],
    ['SOURCE_ACCESS_RESTRICTED', '원본 플랫폼에서 접근이 제한된 영상입니다. 공개된 다른 영상 링크를 입력해 주세요.'],
    ['INTERNAL', '레퍼런스 분석을 완료하지 못했습니다.'],
  ])('owns the message for %s instead of rendering server text', (code, message) => {
    const response = ReferenceAnalysisStatusResponseSchema.parse({
      ...basicFailed,
      failure: { code, message: 'RAW_PROVIDER_SECRET', retryable: false },
    })
    expect(mapReferenceAnalysis(response).failure).toEqual({ code, message, retryable: false })
  })

  it('copies v3 common insights with grounded evidence', () => {
    const response = CommonReferenceStatusResponseSchema.parse(commonResponse)
    expect(mapCommonReferenceResult(response.result!)).toEqual(response.result)
  })
})
