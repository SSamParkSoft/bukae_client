import { describe, expect, it } from 'vitest'
import basicFailed from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-failed.json'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import commonResponse from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/get-response-completed.json'
import { CommonReferenceStatusResponseSchema, ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { referenceFailureMessage } from '@/lib/errors/referenceFailure'
import { mapCommonReferenceResult, mapReferenceAnalysis } from './referenceIntelligenceMapper'

describe('reference intelligence mappers', () => {
  it('falls back safely for unknown future failure codes', () => {
    expect(referenceFailureMessage('FUTURE_PROVIDER_ERROR')).toBe('요청을 처리하는 중 문제가 발생했어요. 목록에서 작업 상태를 확인해 주세요.')
    expect(referenceFailureMessage('toString')).toBe('요청을 처리하는 중 문제가 발생했어요. 목록에서 작업 상태를 확인해 주세요.')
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
    ['SOURCE_AGE_RESTRICTED', '연령 제한이 없는 공개 영상 링크를 사용해 주세요.'],
    ['SOURCE_ACCESS_RESTRICTED', '비공개이거나 접근이 제한된 영상이에요. 공개된 다른 영상 링크를 사용해 주세요.'],
    ['INTERNAL', '요청을 처리하는 중 문제가 발생했어요. 목록에서 작업 상태를 확인해 주세요.'],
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
