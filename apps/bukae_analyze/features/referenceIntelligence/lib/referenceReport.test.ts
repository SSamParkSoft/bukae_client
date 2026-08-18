import { describe, expect, it } from 'vitest'
import type { ReferenceAnalysisResult } from '@/lib/types/domain/referenceIntelligence'
import { buildReferenceReportSections, formatReferenceTime, validateReferenceReportInput } from './referenceReport'

const result: ReferenceAnalysisResult = {
  schemaVersion: 'reference_analysis.v1',
  videoSummary: {
    content: '제품의 장점을 보여준다.',
    flow: '문제에서 해결로 전환한다.',
    threeLineSummary: ['첫째 요약', '둘째 요약', '셋째 요약'],
  },
  transcriptSegments: [{ id: 'segment-1', startSec: 1.4, endSec: 5.6, text: '제품을 보여주는 대사' }],
  frameworkStages: [{
    id: 'stage-1',
    name: '도입',
    startSec: 0,
    endSec: 6,
    role: 'HOOK',
    contentSummary: '관심을 여는 단계',
    transcriptSegmentIds: ['segment-1'],
    style: {
      camera: [{ startSec: 0, endSec: 2, description: '클로즈업', role: 'framing', intensity: 'high' }],
      composition: [],
      editing: [],
      caption: [],
      bgm: [],
      soundEffects: [],
      emotion: [],
    },
  }],
  overallStyle: {
    summary: '선명한 스타일',
    visualTone: '밝은 톤',
    editingRhythm: '빠른 리듬',
    captionStrategy: '짧은 자막',
    soundStrategy: '효과음 중심',
    emotionalArc: '호기심에서 확신으로',
  },
  exportPrompt: '새로운 제품 소개 프롬프트',
}

const input = {
  title: '  레퍼런스 제목  ',
  sourceUrl: ' https://example.com/reference ' ,
  memo: '  메모  ',
  result,
}

describe('reference report contract', () => {
  it('trims required and optional metadata', () => {
    expect(validateReferenceReportInput(input)).toEqual({
      ok: true,
      data: {
        title: '레퍼런스 제목',
        sourceUrl: 'https://example.com/reference',
        memo: '메모',
        result,
      },
    })
  })

  it('uses an untitled label only for blank PDF titles', () => {
    expect(validateReferenceReportInput({ ...input, title: null })).toMatchObject({
      ok: true,
      data: { title: '제목없음' },
    })
    expect(validateReferenceReportInput({ ...input, title: '  ' })).toMatchObject({
      ok: true,
      data: { title: '제목없음' },
    })
  })

  it('rejects missing required URL and result fields', () => {
    expect(validateReferenceReportInput({ ...input, sourceUrl: null })).toMatchObject({ code: 'SOURCE_URL_REQUIRED' })
    expect(validateReferenceReportInput({ ...input, result: null })).toMatchObject({ code: 'RESULT_REQUIRED' })
    expect(validateReferenceReportInput({ ...input, sourceUrl: 'not a url' })).toMatchObject({ code: 'SOURCE_URL_INVALID' })
  })

  it('normalizes blank memo and formats bounded timecodes', () => {
    expect(validateReferenceReportInput({ ...input, memo: '   ' })).toMatchObject({ ok: true, data: { memo: null } })
    expect(formatReferenceTime(65.4)).toBe('1:05')
    expect(formatReferenceTime(-4)).toBe('0:00')
    expect(formatReferenceTime(Number.NaN)).toBe('0:00')
  })

  it('maps summary, transcript, framework, styles, and prompt', () => {
    const sections = buildReferenceReportSections(result)

    expect(sections.summary).toEqual(['제품의 장점을 보여준다.', '문제에서 해결로 전환한다.', '첫째 요약', '둘째 요약', '셋째 요약'])
    expect(sections.transcript).toEqual([{ timecode: '0:01 - 0:06', text: '제품을 보여주는 대사' }])
    expect(sections.framework).toEqual([{
      name: '도입',
      role: 'HOOK',
      contentSummary: '관심을 여는 단계',
      transcript: ['제품을 보여주는 대사'],
    }])
    expect(sections.style).toEqual([
      { label: '전체 스타일', values: ['전체 요약: 선명한 스타일', '시각적 톤: 밝은 톤', '편집 리듬: 빠른 리듬', '자막 전략: 짧은 자막', '사운드 전략: 효과음 중심', '감정 곡선: 호기심에서 확신으로'] },
      { label: '도입 스타일', values: ['클로즈업'] },
    ])
    expect(sections.prompt).toBe('새로운 제품 소개 프롬프트')
  })

  it('hides legitimately absent optional sections and rejects a fully empty result', () => {
    const sparseResult = {
      ...result,
      transcriptSegments: [],
      frameworkStages: [],
      overallStyle: {
        summary: '',
        visualTone: '',
        editingRhythm: '',
        captionStrategy: '',
        soundStrategy: '',
        emotionalArc: '',
      },
      exportPrompt: '',
    }
    const sparseSections = buildReferenceReportSections(sparseResult)
    expect(sparseSections.transcript).toEqual([])
    expect(sparseSections.framework).toEqual([])
    expect(sparseSections.style).toEqual([])
    expect(sparseSections.prompt).toBeNull()

    const emptyResult = {
      ...sparseResult,
      videoSummary: { content: '', flow: '', threeLineSummary: ['', '', ''] as [string, string, string] },
    } as ReferenceAnalysisResult
    expect(validateReferenceReportInput({ ...input, result: emptyResult })).toMatchObject({ code: 'RESULT_CONTENT_REQUIRED' })
  })
})
