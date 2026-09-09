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
    const expectOrder = (earlier: string, later: string) => {
      expect(prompt.indexOf(earlier)).toBeGreaterThanOrEqual(0)
      expect(prompt.indexOf(later)).toBeGreaterThanOrEqual(0)
      expect(prompt.indexOf(earlier)).toBeLessThan(prompt.indexOf(later))
    }

    expect(prompt).toContain('# BUKAE 레퍼런스 기반 영상 기획 대화')
    expect(prompt).toContain('Ask exactly one user question at a time.')
    expect(prompt).toContain('## 8개 준비 체크리스트')
    expect(prompt).toContain('진행은 총 5단계입니다.')
    expect(prompt).toContain('Bukae(부캐)의 분석을 바탕으로, 새로운 영상을 구상하실 수 있도록 도와드릴게요.')
    expect(prompt).not.toContain('Bukae(부캐)를 사용해주셔서 감사합니다.')
    expect(prompt).toContain('Final Review Gate')
    expect(prompt).toContain('# 최종 영상 기획안')
    expect(prompt).toContain('## 6. 촬영 체크리스트')
    expect(prompt).toContain('프레임워크 내용:')
    expect(prompt).toContain('연출 해석:')
    expect(prompt).toContain('관찰 근거:')
    expect(prompt).toContain('사용된 장면 해석:')
    expect(prompt).toContain('관련 대사:')
    expectOrder('프레임워크 내용:', '연출 해석:')
    expectOrder('연출 해석:', '관찰 근거:')
    expectOrder('관찰 근거:', '사용된 장면 해석:')
    expectOrder('사용된 장면 해석:', '관련 대사:')
    expect(prompt).not.toContain('통합 해석:')
    expect(prompt).not.toContain('영상 근거:')
    expect(prompt).not.toContain('장면 근거:')
    expect(prompt).toContain('관찰 근거와 사용된 장면 해석에서 화면상 사실을 먼저 확인')
    expect(prompt).toContain('연출 해석을 중심으로 제작 의도와 의도된 감정을 추론')
    expect(prompt).toContain('작품 고유 인물·소재·대사와 분리해 재사용 가능한 연출 원리로 일반화')
    expect(prompt).toContain('사용자의 새 주제, 대상 시청자, 핵심 메시지와 촬영 조건에 맞게 변형')
    expect(prompt).toContain('관찰 사실, 분석에 포함된 해석, 외부 AI의 창작적 변형을 혼동하지 않는다')
    expect(prompt).toContain('타임스탬프는 내부 위치 정보')
    expect(prompt).toContain('특정 장면이나 구간을 구별하는 데 필요한 경우에만 사용자에게 노출')
    expect(prompt).toContain(result.videoSummary.content)
    expect(prompt).toContain(result.frameworkStages[0]!.integratedInterpretation)
    expect(prompt).toContain(result.frameworkStages[0]!.videoEvidence[0]!.observation)
    expect(prompt).toContain(result.scenes[0]!.visibleContent)
    expect(prompt).toContain(result.transcriptSegments[0]!.text)
    expect(prompt).not.toContain('exportPrompt')
    expect(prompt).not.toContain('overallStyle')
  })
})
