import type { PromptPhase } from '@/lib/types/domain/referenceIntelligence'
import type { ReferenceAnalysisResult } from '@/lib/types/domain/referenceIntelligence'

export const PROMPT_PHASE_LABELS: Record<PromptPhase, string> = {
  PHASE_1: '제작 목표',
  PHASE_2: '레퍼런스 방향',
  PHASE_3: '새 프레임워크',
  PHASE_4: '검토와 보완',
  PHASE_5: '다음 제작 과제',
}

export type ReferencePromptProjection = {
  videoSummary: Pick<ReferenceAnalysisResult['videoSummary'], 'content' | 'flow' | 'threeLineSummary'>
  frameworkStages: Array<Pick<ReferenceAnalysisResult['frameworkStages'][number], 'name' | 'contentSummary'>>
  overallStyle: Pick<ReferenceAnalysisResult['overallStyle'], 'summary' | 'visualTone' | 'editingRhythm' | 'captionStrategy' | 'soundStrategy' | 'emotionalArc'>
}

export function createReferencePromptProjection(result: ReferenceAnalysisResult): ReferencePromptProjection {
  return {
    videoSummary: {
      content: result.videoSummary.content,
      flow: result.videoSummary.flow,
      threeLineSummary: result.videoSummary.threeLineSummary,
    },
    frameworkStages: result.frameworkStages.map(({ name, contentSummary }) => ({ name, contentSummary })),
    overallStyle: {
      summary: result.overallStyle.summary,
      visualTone: result.overallStyle.visualTone,
      editingRhythm: result.overallStyle.editingRhythm,
      captionStrategy: result.overallStyle.captionStrategy,
      soundStrategy: result.overallStyle.soundStrategy,
      emotionalArc: result.overallStyle.emotionalArc,
    },
  }
}

const PREPARATION_CHECKLIST = [
  '영상 주제',
  '대상 시청자',
  '핵심 메시지',
  '영상 길이',
  '출연자와 촬영 환경',
  '톤과 분위기',
  '필수 요소',
  '제외할 요소',
]

export function buildInteractiveReferencePrompt(projection: ReferencePromptProjection): string {
  const checklist = PREPARATION_CHECKLIST.map((item) => `[ ] ${item}`).join('\n')
  const stages = projection.frameworkStages.length > 0
    ? projection.frameworkStages.map((stage, index) => `${index + 1}. ${stage.name}: ${stage.contentSummary}`).join('\n')
    : '분석된 프레임워크 단계 없음'
  const summary = projection.videoSummary.threeLineSummary.map((line, index) => `${index + 1}. ${line}`).join('\n')

  return `준비 체크리스트
${checklist}

위 체크리스트를 위에서부터 하나씩 확인하세요. 한 번에 정확히 한 질문만 하세요. 사용자가 답한 항목은 [x], 아직 답하지 않은 항목은 [ ]로 표시하세요. 현재 항목이 모호할 때만 그 항목을 다시 물어보고, 모든 항목이 [x]가 되기 전에는 최종 결과를 만들지 마세요.

참고 구조 신호
- 요약: ${projection.videoSummary.content}
- 흐름: ${projection.videoSummary.flow}
- 핵심 정리:
${summary}
- 단계별 진행:
${stages}
- 전체 스타일: ${projection.overallStyle.summary}
- 시각적 톤: ${projection.overallStyle.visualTone}
- 편집 리듬: ${projection.overallStyle.editingRhythm}
- 자막 전략: ${projection.overallStyle.captionStrategy}
- 사운드 전략: ${projection.overallStyle.soundStrategy}
- 감정 곡선: ${projection.overallStyle.emotionalArc}

참고 구조와 기법만 적용하고 레퍼런스의 문구, 대사, 고유한 내용은 복사하지 마세요. 모든 체크리스트가 완료되면 다음을 새롭게 작성하세요: 콘셉트, 전체 대사, 구간별 대사, 장면 순서, 구도·카메라·촬영, 편집 리듬·전환, 자막·그래픽, BGM·효과음, 감정 곡선, 촬영 체크리스트.`
}

export async function copyPromptText(promptText: string | null): Promise<boolean> {
  if (!promptText || typeof navigator === 'undefined' || !navigator.clipboard) return false
  await navigator.clipboard.writeText(promptText)
  return true
}
