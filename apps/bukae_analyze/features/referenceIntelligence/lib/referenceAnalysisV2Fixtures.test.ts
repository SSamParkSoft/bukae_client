import { describe, expect, it } from 'vitest'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { referenceAnalysisV2Fixtures } from '../../../e2e/mock-api/src/fixtures/reference-analysis-response-v2'

describe('reference-analysis-response.v2 shared fixtures', () => {
  it('accepts the completed, nonterminal, failed, expired, and legacy-unavailable cases', () => {
    expect(ReferenceAnalysisStatusResponseSchema.parse(referenceAnalysisV2Fixtures.completed).status).toBe('COMPLETED')

    for (const response of Object.values(referenceAnalysisV2Fixtures.nonterminal)) {
      expect(ReferenceAnalysisStatusResponseSchema.parse(response).result).toBeNull()
    }

    for (const response of Object.values(referenceAnalysisV2Fixtures.failedExpired)) {
      expect(ReferenceAnalysisStatusResponseSchema.parse(response).status).toMatch(/FAILED|EXPIRED/)
    }

    expect(ReferenceAnalysisStatusResponseSchema.parse(referenceAnalysisV2Fixtures.legacyV1Unavailable).failure).toMatchObject({
      code: 'REFERENCE_ANALYSIS_VERSION_UNSUPPORTED',
      retryable: false,
    })
  })

  it('rejects the invalid linkage case before it can be displayed as completed', () => {
    expect(() => ReferenceAnalysisStatusResponseSchema.parse(referenceAnalysisV2Fixtures.invalidLinkage)).toThrow()
  })
})
