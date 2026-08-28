import { describe, expect, it } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { buildReferenceReportSections, formatReferenceTime, validateReferenceReportInput } from './referenceReport'

const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
const input = {
  title: ' 레퍼런스 제목 ',
  sourceUrl: response.sourceUrl,
  memo: ' 메모 ',
  durationSec: response.durationSec,
  result: response.result,
}

describe('V3 reference report', () => {
  it('validates metadata and maps integrated interpretation, evidence, and scenes', () => {
    expect(validateReferenceReportInput(input)).toMatchObject({
      ok: true,
      data: { title: '레퍼런스 제목', memo: '메모' },
    })

    const sections = buildReferenceReportSections(response.result!)
    expect(sections.summary).toEqual({
      content: response.result!.videoSummary.content,
      flow: response.result!.videoSummary.flow,
      points: response.result!.videoSummary.threeLineSummary,
    })
    expect(sections.framework[0]).toMatchObject({
      integratedInterpretation: response.result!.frameworkStages[0]!.integratedInterpretation,
      evidence: [{ observation: response.result!.frameworkStages[0]!.videoEvidence[0]!.observation }],
      scenes: [{ visibleContent: response.result!.scenes[0]!.visibleContent }],
    })
    expect(JSON.stringify(sections)).not.toContain('overallStyle')
    expect(JSON.stringify(sections)).not.toContain('exportPrompt')
  })

  it('fails before generation when required report input is absent', () => {
    expect(validateReferenceReportInput({ ...input, sourceUrl: null })).toMatchObject({ code: 'SOURCE_URL_REQUIRED' })
    expect(validateReferenceReportInput({ ...input, durationSec: null })).toMatchObject({ code: 'DURATION_REQUIRED' })
    expect(validateReferenceReportInput({ ...input, result: null })).toMatchObject({ code: 'RESULT_REQUIRED' })
    expect(formatReferenceTime(65.4)).toBe('01:05.4')
  })

  it('fails when summary, framework, and transcript content are empty', () => {
    const emptyResult = structuredClone(response.result!)
    emptyResult.videoSummary.content = ''
    emptyResult.videoSummary.flow = ''
    emptyResult.videoSummary.threeLineSummary = ['', '', '']
    emptyResult.transcriptSegments = []
    emptyResult.scenes = []
    emptyResult.frameworkStages = []

    expect(validateReferenceReportInput({ ...input, result: emptyResult })).toMatchObject({
      ok: false,
      code: 'RESULT_CONTENT_REQUIRED',
    })
  })
})
