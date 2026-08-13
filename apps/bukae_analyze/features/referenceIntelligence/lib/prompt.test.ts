import { describe, expect, it } from 'vitest'
import type { ReferenceAnalysisResult } from '@/lib/types/domain/referenceIntelligence'
import { buildInteractiveReferencePrompt, createReferencePromptProjection } from './prompt'

const result: ReferenceAnalysisResult = {
  schemaVersion: 'reference_analysis.v1',
  videoSummary: { content: '분석 요약', flow: '도입에서 결론으로 이어지는 흐름', threeLineSummary: ['첫째', '둘째', '셋째'] },
  transcriptSegments: [{ id: 'segment-1', startSec: 0, endSec: 5, text: '원본 대사에 포함하면 안 되는 문장' }],
  frameworkStages: [{
    id: 'stage-1',
    name: '도입',
    startSec: 0,
    endSec: 5,
    role: 'HOOK',
    contentSummary: '관심을 여는 장면',
    transcriptSegmentIds: ['segment-1'],
    style: {
      camera: [{ startSec: 0, endSec: 5, description: '원본 스타일 설명', role: 'FRAMING', intensity: 'high' }],
      composition: [],
      editing: [],
      caption: [],
      bgm: [],
      soundEffects: [],
      emotion: [],
    },
  }],
  overallStyle: {
    summary: '전체 스타일 요약',
    visualTone: '밝은 시각 톤',
    editingRhythm: '빠른 편집',
    captionStrategy: '짧은 자막',
    soundStrategy: '효과음 중심',
    emotionalArc: '호기심에서 확신으로',
  },
  exportPrompt: '기술 프롬프트에 포함하면 안 되는 값',
}

describe('reference prompt projection', () => {
  it('keeps only the approved narrative fields for the local builder', () => {
    const projection = createReferencePromptProjection(result)

    expect(projection).toEqual({
      videoSummary: result.videoSummary,
      frameworkStages: [{ name: '도입', contentSummary: '관심을 여는 장면' }],
      overallStyle: result.overallStyle,
    })
  })

  it('starts with the checklist and creates an original interactive deliverable contract', () => {
    const prompt = buildInteractiveReferencePrompt(createReferencePromptProjection(result))

    expect(prompt.startsWith('준비 체크리스트\n')).toBe(true)
    expect((prompt.match(/^\[ \]/gm) ?? []).length).toBe(8)
    expect(prompt).toContain('한 번에 정확히 한 질문만 하세요')
    expect(prompt).toContain('[x]')
    expect(prompt).toContain('모든 항목이 [x]가 되기 전에는 최종 결과를 만들지 마세요')
    expect(prompt).toContain('전체 대사')
    expect(prompt).toContain('구간별 대사')
    expect(prompt).toContain('도입에서 결론으로 이어지는 흐름')
    expect(prompt).not.toContain('원본 대사에 포함하면 안 되는 문장')
    expect(prompt).not.toContain('원본 스타일 설명')
    expect(prompt).not.toContain('기술 프롬프트에 포함하면 안 되는 값')
    expect(prompt).not.toContain('HOOK')
    expect(prompt).not.toContain('FRAMING')
  })
})
