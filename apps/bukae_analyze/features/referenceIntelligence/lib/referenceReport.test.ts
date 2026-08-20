import { describe, expect, it } from 'vitest'
import type { ReferenceAnalysisResult } from '@/lib/types/domain/referenceIntelligence'
import { buildReferenceReportSections, formatReferenceTime, validateReferenceReportInput } from './referenceReport'

const result: ReferenceAnalysisResult = {
  schemaVersion: 'reference_analysis.v2',
  videoSummary: {
    content: '제품의 장점을 보여준다.',
    flow: '문제에서 해결로 전환한다.',
    threeLineSummary: ['첫째 요약', '둘째 요약', '셋째 요약'],
  },
  transcriptSegments: [{ id: 'segment-1', startSec: 1.4, endSec: 5.6, text: '제품을 보여주는 대사' }],
  scenes: [],
  frameworkStages: [{
    id: 'stage-1',
    name: '도입',
    startSec: 0,
    endSec: 6,
    role: 'HOOK',
    contentSummary: '관심을 여는 단계',
    sceneIds: [],
    transcriptSegmentIds: ['segment-1'],
    style: {
      camera: [{ startSec: 0, endSec: 2, role: 'framing', intensity: 'high', choice: '클로즈업', effect: '주제 강조', pattern: '인물 중심', sceneIds: ['scene-1'] }],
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
  durationSec: 6,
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
        durationSec: 6,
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

  it('normalizes blank memo and preserves fractional timecodes without repairing invalid values', () => {
    expect(validateReferenceReportInput({ ...input, memo: '   ' })).toMatchObject({ ok: true, data: { memo: null } })
    expect(formatReferenceTime(65.4)).toBe('01:05.4')
    expect(() => formatReferenceTime(-4)).toThrow(RangeError)
    expect(() => formatReferenceTime(Number.NaN)).toThrow(RangeError)
  })

  it('maps summary, transcript, framework, and styles', () => {
    const sections = buildReferenceReportSections(result)

    expect(sections.summary).toEqual(['제품의 장점을 보여준다.', '문제에서 해결로 전환한다.', '첫째 요약', '둘째 요약', '셋째 요약'])
    expect(sections.transcript).toEqual([{ timecode: '00:01.4 - 00:05.6', text: '제품을 보여주는 대사' }])
    expect(sections.framework).toEqual([{
      timecode: '00:00 - 00:06',
      name: '도입',
      role: 'HOOK',
      contentSummary: '관심을 여는 단계',
      transcript: ['제품을 보여주는 대사'],
    }])
    expect(sections.style).toEqual([
      {
        label: '전체 스타일',
        values: ['전체 요약: 선명한 스타일', '시각적 톤: 밝은 톤', '편집 리듬: 빠른 리듬', '자막 전략: 짧은 자막', '사운드 전략: 효과음 중심', '감정 곡선: 호기심에서 확신으로'],
      },
      {
        label: '도입 스타일',
        values: [],
        observations: [{ categoryLabel: '카메라', timecode: '00:00 - 00:02', choice: '클로즈업', effect: '주제 강조', pattern: '인물 중심' }],
      },
    ])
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

    const emptyResult = {
      ...sparseResult,
      videoSummary: { content: '', flow: '', threeLineSummary: ['', '', ''] as [string, string, string] },
    } as ReferenceAnalysisResult
    expect(validateReferenceReportInput({ ...input, result: emptyResult })).toMatchObject({ code: 'RESULT_CONTENT_REQUIRED' })
  })

  it('fails closed when duration is missing or any timestamp-bearing category is invalid', () => {
    expect(validateReferenceReportInput({ ...input, durationSec: null })).toMatchObject({ code: 'DURATION_REQUIRED' })

    const invalidStyleResult = structuredClone(result)
    invalidStyleResult.frameworkStages[0]!.style.emotion = [{ startSec: 6.001, endSec: 6.002, role: 'style', intensity: 'medium', choice: 'invalid', effect: 'invalid', pattern: 'invalid', sceneIds: ['scene-1'] }]
    expect(validateReferenceReportInput({ ...input, result: invalidStyleResult })).toMatchObject({ code: 'RESULT_TIMESTAMP_INVALID' })
  })
})
