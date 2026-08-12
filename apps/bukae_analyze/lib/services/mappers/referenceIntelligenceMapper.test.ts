import { describe, expect, it } from 'vitest'
import { mapCommonReferenceResult, mapIndividualReferenceResult } from './referenceIntelligenceMapper'

const sourceId = '11111111-1111-4111-8111-111111111111'
const resultId = '22222222-2222-4222-8222-222222222222'

describe('reference intelligence mapper', () => {
  it('preserves dynamic individual framework data and separate lenses', () => {
    const result = mapIndividualReferenceResult({
      schemaVersion: 'reference-individual.v1',
      referenceAnalysisId: resultId,
      sourceId,
      source: {
        originalUrl: 'https://www.youtube.com/shorts/example',
        platform: 'YOUTUBE',
        platformVideoId: 'example',
        durationSec: 90,
      },
      summary3Lines: ['one', 'two', 'three'],
      timeline: [{ momentId: 'm1', startTimeSec: 0, endTimeSec: 5, summary: 'hook', role: 'attention' }],
      frameworkSteps: [{
        stepId: 'step-1',
        title: 'Open with contrast',
        primaryRole: 'HOOK',
        secondaryRoles: ['MESSAGE'],
        summary: 'A contrast opens the flow.',
        importantMoments: [{ momentId: 'm1', startTimeSec: 0, endTimeSec: 5, quote: null, meaning: 'Fast context.' }],
        techniques: { shooting: ['close-up'], editing: ['hard cut'], captions: [], sound: [] },
        metricExplanations: [{ value: 5, unit: 'sec', meaning: 'short opening' }],
      }],
      style: { visual: ['high contrast'], editing: [], captions: [], sound: [], delivery: [] },
      lenses: [{ stageKey: 'HOOK', summary: 'attention first' }],
      generatedAt: '2026-07-30T00:00:00Z',
    })

    expect(result.frameworkSteps[0]?.primaryRole).toBe('HOOK')
    expect(result.frameworkSteps[0]?.techniques.shooting).toEqual(['close-up'])
    expect(result.lenses[0]?.stageKey).toBe('HOOK')
  })

  it('keeps common patterns separate from source-specific expansion', () => {
    const result = mapCommonReferenceResult({
      schemaVersion: 'reference-common.v1',
      commonAnalysisId: resultId,
      sourceIds: [sourceId],
      patterns: [{ patternId: 'p1', semanticRole: 'HOOK', sharedMeaning: 'immediate context', techniqueCombinations: ['contrast'], sourceIds: [sourceId], frequency: 1, effect: 'clarity', contexts: ['open'] }],
      alternatives: [{ semanticRole: 'HOOK', expression: 'question', difference: 'more direct', techniques: ['question'], sourceIds: [sourceId] }],
      sourceSummaries: [{ sourceId, summary3Lines: ['one', 'two', 'three'], frameworkTree: [{ stepId: 'step-1', title: 'Open', primaryRole: 'HOOK', secondaryRoles: [], importantMoments: [] }] }],
      generatedAt: '2026-07-30T00:00:00Z',
    })

    expect(result.patterns[0]?.semanticRole).toBe('HOOK')
    expect(result.sourceSummaries[0]?.frameworkTree[0]?.title).toBe('Open')
  })
})
