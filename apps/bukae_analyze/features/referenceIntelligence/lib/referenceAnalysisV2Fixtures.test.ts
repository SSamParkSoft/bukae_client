import { describe, expect, it } from 'vitest'
import { ReferenceAnalysisResultSchema, ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { referenceAnalysisV2Fixtures } from '../../../e2e/mock-api/src/fixtures/reference-analysis-response-v2'

describe('reference-analysis-response.v2 shared fixtures', () => {
  it('accepts the completed, nonterminal, failed, expired, and legacy-unavailable cases', () => {
    const completed = ReferenceAnalysisStatusResponseSchema.parse(referenceAnalysisV2Fixtures.completed)
    expect(completed.status).toBe('COMPLETED')
    expect(completed.result?.scenes[0]?.id).toBe('scene-001')
    expect(completed.result?.frameworkStages[0]?.sceneIds).toEqual(['scene-001'])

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

    expect(referenceAnalysisV2Fixtures.manifest).toMatchObject({
      schemaVersion: 'reference-analysis-fixture-bundle.v2',
      publicEnvelope: 'reference-analysis-response.v2',
      nestedResult: 'reference_analysis.v2',
      legacyFailureCode: 'REFERENCE_ANALYSIS_VERSION_UNSUPPORTED',
      lifecycle: ['QUEUED', 'METADATA_PENDING', 'ANALYZING', 'PERSISTING', 'COMPLETED', 'FAILED', 'EXPIRED'],
    })
    expect(referenceAnalysisV2Fixtures.manifest.forbiddenAliases).toHaveLength(2)
  })

  it('rejects the invalid linkage case before it can be displayed as completed', () => {
    const parsed = ReferenceAnalysisResultSchema.safeParse(referenceAnalysisV2Fixtures.invalidLinkage.result)

    expect(referenceAnalysisV2Fixtures.invalidLinkage.expected).toEqual({
      accepted: false,
      failure: 'REFERENCE_ANALYSIS_CONTRACT_INVALID',
      display: false,
      report: false,
      pdf: false,
    })
    expect(parsed.success).toBe(false)
    if (parsed.success) return
    expect(parsed.error.issues).toEqual(expect.arrayContaining([
      expect.objectContaining({ path: ['frameworkStages', 0, 'sceneIds', 0] }),
    ]))
  })
})
