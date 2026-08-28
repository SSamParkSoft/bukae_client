import { describe, expect, it } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { toReferenceAnalysisView } from './referenceViewTypes'
import { buildInteractiveReferencePrompt, createReferencePromptProjection } from './prompt'

describe('v3 framework interpretation copy', () => {
  it('copies only the displayed integrated interpretations', () => {
    const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
    const result = toReferenceAnalysisView(response).result!
    const prompt = buildInteractiveReferencePrompt(createReferencePromptProjection(result))

    expect(prompt).toBe(result.frameworkStages.map((stage) => stage.integratedInterpretation).join('\n\n'))
    expect(prompt).not.toContain('exportPrompt')
  })
})
