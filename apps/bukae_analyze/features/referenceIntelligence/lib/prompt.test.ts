import { describe, expect, it } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { toReferenceAnalysisView } from './referenceViewTypes'
import { buildInteractiveReferencePrompt, createReferencePromptProjection } from './prompt'

describe('v3 interactive reference prompt', () => {
  it('preserves the existing planning conversation and injects V3 evidence', () => {
    const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
    const result = toReferenceAnalysisView(response).result!
    const prompt = buildInteractiveReferencePrompt(createReferencePromptProjection(result, response.durationSec))

    expect(prompt).toContain('# BUKAE 레퍼런스 기반 영상 기획 대화')
    expect(prompt).toContain('Ask exactly one user question at a time.')
    expect(prompt).toContain('## 8개 준비 체크리스트')
    expect(prompt).toContain(result.videoSummary.content)
    expect(prompt).toContain(result.frameworkStages[0]!.integratedInterpretation)
    expect(prompt).toContain(result.frameworkStages[0]!.videoEvidence[0]!.observation)
    expect(prompt).toContain(result.scenes[0]!.visibleContent)
    expect(prompt).not.toContain('exportPrompt')
    expect(prompt).not.toContain('overallStyle')
  })
})
