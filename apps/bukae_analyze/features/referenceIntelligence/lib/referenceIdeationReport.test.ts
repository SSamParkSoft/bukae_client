import { describe, expect, it } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import ideationResponse from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-completed.json'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import type { ReferenceAnalysis } from '@/lib/types/domain/referenceIntelligence'
import type { ReferenceIdeation } from '@/lib/types/domain/referenceIdeation'
import { buildReferenceIdeationReport } from './referenceIdeationReport'

function inputs() {
  const ideation = structuredClone(ideationResponse) as ReferenceIdeation
  const analyses = ideation.sources.map((source) => {
    const analysis = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
    analysis.sourceId = source.sourceId
    analysis.referenceAnalysisId = source.referenceAnalysisId
    analysis.sourceUrl = source.sourceUrl!
    analysis.result!.frameworkStages[0]!.videoEvidence[0]!.referenceAnalysisId = source.referenceAnalysisId
    return analysis
  }) as [ReferenceAnalysis, ReferenceAnalysis]
  return { ideation, analyses }
}

describe('buildReferenceIdeationReport', () => {
  it('keeps every idea and full A/B public analysis, including unlinked scenes, in an independent snapshot', () => {
    const { ideation, analyses } = inputs()
    analyses[1].result!.scenes.push({ ...analyses[1].result!.scenes[0]!, id: 'unlinked', visibleContent: '미연결 장면 전체 내용' })
    analyses[1].result!.transcriptSegments[0]!.text = '긴 전체 대사. '.repeat(3_000)
    const before = structuredClone({ ideation, analyses })
    const data = buildReferenceIdeationReport(ideation, analyses)

    expect(data.ideas).toEqual(ideation.result!.ideas)
    expect(data.sources.map((source) => source.label)).toEqual(['A', 'B'])
    analyses.forEach((analysis, index) => {
      expect(data.sources[index]).toMatchObject({
        sourceId: analysis.sourceId, referenceAnalysisId: analysis.referenceAnalysisId,
        sourceUrl: analysis.sourceUrl, title: analysis.title ?? '제목없음', platform: analysis.platform,
        platformVideoId: analysis.platformVideoId, durationSec: analysis.durationSec,
        createdAt: analysis.createdAt, updatedAt: analysis.updatedAt, result: analysis.result,
      })
    })
    expect({ ideation, analyses }).toEqual(before)
    ideation.result!.ideas[0].title = '이후 변경'
    analyses[1].result!.scenes.pop()
    expect(data.ideas[0].title).toBe(before.ideation.result!.ideas[0].title)
    expect(data.sources[1].result.scenes).toHaveLength(2)
  })

  it.each([
    'ideation incomplete', 'ideation result missing', 'analysis incomplete', 'analysis result missing',
    'source id', 'analysis id', 'source order', 'missing source', 'duplicate sources',
    'idea direction', 'idea order', 'evidence source', 'evidence stage', 'evidence range',
    'duration', 'transcript range', 'scene range', 'scene reference', 'source URL',
  ])('rejects invalid input before rendering or purchasing: %s', (failure) => {
    const { ideation, analyses } = inputs()
    const result = analyses[1].result!
    if (failure === 'ideation incomplete') ideation.status = 'ANALYZING'
    if (failure === 'ideation result missing') ideation.result = null
    if (failure === 'analysis incomplete') analyses[1].status = 'FAILED'
    if (failure === 'analysis result missing') analyses[1].result = null
    if (failure === 'source id') analyses[1].sourceId = analyses[0].sourceId
    if (failure === 'analysis id') analyses[1].referenceAnalysisId = analyses[0].referenceAnalysisId
    if (failure === 'source order') analyses.reverse()
    if (failure === 'missing source') analyses.pop()
    if (failure === 'duplicate sources') ideation.sourceIds[1] = ideation.sourceIds[0]
    if (failure === 'idea direction') ideation.result!.ideas[0].topicSourceId = ideation.sourceIds[1]
    if (failure === 'idea order') ideation.result!.ideas.reverse()
    if (failure === 'evidence source') result.frameworkStages[0]!.videoEvidence[0]!.referenceAnalysisId = analyses[0].referenceAnalysisId
    if (failure === 'evidence stage') result.frameworkStages[0]!.videoEvidence[0]!.frameworkStageId = 'missing'
    if (failure === 'evidence range') result.frameworkStages[0]!.videoEvidence[0]!.endSec = 2
    if (failure === 'duration') analyses[1].durationSec = null
    if (failure === 'transcript range') result.transcriptSegments[0]!.startSec = Number.NaN
    if (failure === 'scene range') result.scenes[0]!.endSec = 999
    if (failure === 'scene reference') result.frameworkStages[0]!.sceneIds = ['missing']
    if (failure === 'source URL') analyses[1].sourceUrl = 'javascript:alert(1)'
    expect(() => buildReferenceIdeationReport(ideation, analyses)).toThrow()
  })
})
