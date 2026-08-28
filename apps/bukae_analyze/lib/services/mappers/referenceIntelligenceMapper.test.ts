import { describe, expect, it } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import commonResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/common-v2-public-completed.json'
import { CommonReferenceStatusResponseSchema, ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { mapCommonReferenceResult, mapReferenceAnalysis } from './referenceIntelligenceMapper'

describe('reference intelligence mappers', () => {
  it('copies v3 integrated interpretation and evidence', () => {
    const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
    const mapped = mapReferenceAnalysis(response)
    expect(mapped.result!.frameworkStages[0]).toMatchObject({
      integratedInterpretation: response.result!.frameworkStages[0]!.integratedInterpretation,
      videoEvidence: response.result!.frameworkStages[0]!.videoEvidence,
    })
  })

  it('copies v2 common insights with optional evidence', () => {
    const response = CommonReferenceStatusResponseSchema.parse(commonResponse)
    expect(mapCommonReferenceResult(response.result!)).toEqual(response.result)
  })
})
