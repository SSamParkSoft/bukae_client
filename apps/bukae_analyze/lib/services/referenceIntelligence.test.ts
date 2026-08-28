import { describe, expect, it, vi } from 'vitest'
import basicCompleted from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import basicFailed from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-failed.json'
import commonCompleted from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/common-v2-public-completed.json'
import commonFailed from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/common-v2-public-failed.json'
import { CommonReferenceStatusResponseSchema, ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'

const mocks = vi.hoisted(() => ({ apiFetch: vi.fn(), throwServiceResponseError: vi.fn() }))
vi.mock('./apiClient', () => ({ apiFetch: mocks.apiFetch }))
vi.mock('./apiError', () => ({ throwServiceResponseError: mocks.throwServiceResponseError }))

import { getHistoryCommonAnalysis, getReferenceAnalysis, unlockReferenceArtifact } from './referenceIntelligence'

function responseJson(body: unknown) {
  return { json: vi.fn().mockResolvedValue(body) } as unknown as Response
}

describe('reference intelligence transport', () => {
  it('strictly parses canonical public v3 basic responses', () => {
    expect(ReferenceAnalysisStatusResponseSchema.parse(basicCompleted)).toEqual(basicCompleted)
    expect(ReferenceAnalysisStatusResponseSchema.parse(basicFailed)).toEqual(basicFailed)
    expect(() => ReferenceAnalysisStatusResponseSchema.parse({ ...basicCompleted, contractVersion: 'v3' })).toThrow()
  })

  it('strictly parses canonical public v2 common responses', () => {
    expect(CommonReferenceStatusResponseSchema.parse(commonCompleted)).toEqual(commonCompleted)
    expect(CommonReferenceStatusResponseSchema.parse(commonFailed)).toEqual(commonFailed)
    expect(() => CommonReferenceStatusResponseSchema.parse({ ...commonCompleted, commonAnalysisEligible: true })).toThrow()
  })

  it('uses strict detail transports for current Basic and Common records', async () => {
    mocks.apiFetch.mockResolvedValueOnce(responseJson(basicCompleted)).mockResolvedValueOnce(responseJson(commonCompleted))
    await expect(getReferenceAnalysis(basicCompleted.referenceAnalysisId)).resolves.toEqual(basicCompleted)
    await expect(getHistoryCommonAnalysis(commonCompleted.commonAnalysisId)).resolves.toEqual(commonCompleted)
  })

  it('unlocks a V3 prompt artifact through the retained backend contract', async () => {
    const entitlement = {
      referenceAnalysisId: basicCompleted.referenceAnalysisId,
      artifactType: 'PROMPT',
      unlocked: true,
      chargedNow: true,
      chargedCredits: 200,
      remainingBalance: 800,
      promptUnlocked: true,
      reportUnlocked: false,
      idempotentReplay: false,
    }
    mocks.apiFetch.mockResolvedValueOnce(responseJson(entitlement))

    await expect(unlockReferenceArtifact(basicCompleted.referenceAnalysisId, 'PROMPT', 'prompt-unlock-1')).resolves.toEqual(entitlement)
    expect(mocks.apiFetch).toHaveBeenCalledWith(
      `/api/v1/reference-analyses/${basicCompleted.referenceAnalysisId}/artifacts/unlock`,
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ artifactType: 'PROMPT' }) })
    )
  })
})
