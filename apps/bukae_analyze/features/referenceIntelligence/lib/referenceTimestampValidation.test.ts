import { describe, expect, it } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { validateReferenceAnalysisTimestamps } from './referenceTimestampValidation'

describe('validateReferenceAnalysisTimestamps', () => {
  it('accepts canonical non-null v3 evidence ranges', () => {
    const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
    expect(validateReferenceAnalysisTimestamps(response.result!, response.durationSec)).toEqual({ ok: true })
  })

  it('fails closed when evidence leaves its framework range', () => {
    const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
    const result = structuredClone(response.result!)
    result.frameworkStages[0]!.videoEvidence[0]!.endSec = result.frameworkStages[0]!.endSec + 1
    expect(validateReferenceAnalysisTimestamps(result, response.durationSec)).toMatchObject({ ok: false, code: 'TIMESTAMP_OUT_OF_RANGE' })
  })
})
