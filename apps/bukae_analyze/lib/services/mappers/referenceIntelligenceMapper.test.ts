import { describe, expect, it } from 'vitest'
import { toReferenceHistoryItem } from '@/lib/types/domain/referenceIntelligence'
import { mapCommonReferenceResult, mapIndividualReferenceResult } from './referenceIntelligenceMapper'

const sourceId = '11111111-1111-4111-8111-111111111111'
const resultId = '22222222-2222-4222-8222-222222222222'

describe('reference intelligence mapper', () => {
  it('preserves the canonical summary, transcript, dynamic stages, and style observations', () => {
    const result = mapIndividualReferenceResult({
      schemaVersion: 'reference_analysis.v2',
      videoSummary: {
        content: '제품의 핵심 장점을 짧게 보여준다.',
        flow: '문제 제시 후 해결 장면으로 전환한다.',
        threeLineSummary: ['one', 'two', 'three'],
      },
      transcriptSegments: [{ id: 'segment-1', startSec: 0, endSec: 5, text: '제품을 보여준다.' }],
      scenes: [],
      frameworkStages: [{
        id: 'stage-1',
        name: 'Open with contrast',
        startSec: 0,
        endSec: 5,
        role: 'HOOK',
        contentSummary: 'A contrast opens the flow.',
        sceneIds: [],
        transcriptSegmentIds: ['segment-1'],
        style: {
          camera: [{ startSec: 0, endSec: 5, role: 'framing', intensity: 'high', choice: 'close-up', effect: 'focus', pattern: 'single subject', sceneIds: ['scene-1'] }],
          composition: [],
          editing: [],
          caption: [],
          bgm: [],
          soundEffects: [],
          emotion: [],
        },
      }],
      overallStyle: {
        summary: 'high contrast',
        visualTone: '선명함',
        editingRhythm: '빠름',
        captionStrategy: '핵심어 중심',
        soundStrategy: '효과음 중심',
        emotionalArc: '호기심에서 확신으로',
      },
      exportPrompt: '제품 소개 영상을 제작한다.',
    })

    expect(result.videoSummary.threeLineSummary).toEqual(['one', 'two', 'three'])
    expect(result.transcriptSegments[0]?.text).toBe('제품을 보여준다.')
    expect(result.frameworkStages[0]?.style.camera[0]?.intensity).toBe('high')
    expect(result.frameworkStages[0]?.style.camera[0]).toMatchObject({ choice: 'close-up', effect: 'focus', pattern: 'single subject', sceneIds: ['scene-1'] })
    expect(result.overallStyle.visualTone).toBe('선명함')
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

  it('maps the strict history contract without detail-only fields', () => {
    expect(toReferenceHistoryItem({
      referenceAnalysisId: resultId,
      sourceId,
      title: null,
      platform: 'YOUTUBE',
      platformVideoId: 'video-1',
      status: 'COMPLETED',
      createdAt: '2026-08-01T00:00:00Z',
      updatedAt: '2026-08-01T00:00:00Z',
      categoryIds: [sourceId],
    })).toEqual({
      referenceAnalysisId: resultId,
      sourceId,
      title: null,
      platform: 'YOUTUBE',
      platformVideoId: 'video-1',
      status: 'COMPLETED',
      createdAt: '2026-08-01T00:00:00Z',
      updatedAt: '2026-08-01T00:00:00Z',
      categoryIds: [sourceId],
    })
  })
})
