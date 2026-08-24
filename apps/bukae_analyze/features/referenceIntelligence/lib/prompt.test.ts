import { describe, expect, it } from 'vitest'
import type { ReferenceAnalysisResultView } from './referenceViewTypes'
import { buildInteractiveReferencePrompt, createReferencePromptProjection } from './prompt'

const styleKeys = ['camera', 'composition', 'editing', 'caption', 'bgm', 'soundEffects', 'emotion'] as const

function createObservation(stageIndex: number, styleIndex: number) {
  const index = stageIndex * styleKeys.length + styleIndex
  return {
    startSec: index,
    endSec: index + 1,
    role: 'framing',
    intensity: 'medium' as const,
    choice: `선택 ${index}: 새로운 주제에 적용할 선택 값`,
    effect: `효과 ${index}: 시청자에게 전달되는 효과`,
    pattern: `패턴 ${index}: 반복 가능한 연출 패턴`,
    sceneIds: [`scene-${index}`],
  }
}

function createStage(stageIndex: number, transcriptSegmentIds: string[]) {
  return {
    id: `stage-${stageIndex}`,
    name: stageIndex === 0 ? '도입' : '전개',
    startSec: stageIndex * 7,
    endSec: stageIndex * 7 + 7,
    contentSummary: `단계 ${stageIndex}의 관심과 감정 흐름을 만드는 내용`,
    transcriptSegmentIds,
    style: Object.fromEntries(styleKeys.map((key, styleIndex) => [key, [createObservation(stageIndex, styleIndex)]])),
  }
}

const result: ReferenceAnalysisResultView = {
  videoSummary: { content: '분석 요약', flow: '도입에서 결론으로 이어지는 흐름', threeLineSummary: ['첫째 핵심', '둘째 핵심', '셋째 핵심'] },
  transcriptSegments: [
    { id: 'segment-1', startSec: 0, endSec: 5, text: '첫 번째 분석 대사' },
    { id: 'segment-2', startSec: 7, endSec: 12, text: '두 번째 분석 대사' },
  ],
  frameworkStages: [createStage(0, ['segment-1']), createStage(1, ['segment-2'])],
  overallStyle: {
    summary: '전체 스타일 요약',
    visualTone: '밝은 시각 톤',
    editingRhythm: '빠른 편집',
    captionStrategy: '짧은 자막',
    soundStrategy: '효과음 중심',
    emotionalArc: '호기심에서 확신으로',
  },
}

describe('reference prompt projection', () => {
  it('keeps every display field while stripping technical linkage fields', () => {
    const projection = createReferencePromptProjection(result, 74)

    expect(projection.durationSec).toBe(74)
    expect(projection.videoSummary).toEqual(result.videoSummary)
    expect(projection.transcriptSegments).toEqual([
      { timecode: '00:00 - 00:05', text: '첫 번째 분석 대사' },
      { timecode: '00:07 - 00:12', text: '두 번째 분석 대사' },
    ])
    expect(projection.frameworkStages).toHaveLength(2)
    expect(projection.frameworkStages[0]).toMatchObject({
      name: '도입',
      timecode: '00:00 - 00:07',
      contentSummary: '단계 0의 관심과 감정 흐름을 만드는 내용',
      transcript: [{ timecode: '00:00 - 00:05', text: '첫 번째 분석 대사' }],
    })
    expect(projection.frameworkStages[0]?.styles.map((style) => style.key)).toEqual([...styleKeys])
    expect(projection.frameworkStages[0]?.styles.every((style) => style.observations[0]?.choice && style.observations[0]?.effect && style.observations[0]?.pattern)).toBe(true)
    const serializedProjection = JSON.stringify(projection)
    expect(serializedProjection).not.toContain('stage-0')
    expect(serializedProjection).not.toContain('segment-1')
    expect(serializedProjection).not.toContain('scene-0')
  })

  it('serializes the complete analysis and the interactive planning contract', () => {
    const prompt = buildInteractiveReferencePrompt(createReferencePromptProjection(result, 74))

    expect(prompt.startsWith('# BUKAE 레퍼런스 기반 영상 기획 대화\n')).toBe(true)
    expect((prompt.match(/^\[ \]/gm) ?? []).length).toBe(8)
    for (const section of [
      '## Mission',
      '## Absolute Rules',
      '## Source-of-Truth Analysis',
      '## Reference Insight Presentation Rule',
      '## Cumulative Requirements Checklist',
      '## Conversation Welcome',
      '## Creative Decision Priority',
      '## Reference Application Scope',
      '## Reference Scope Question Format',
      '## Application Strength',
      '## Conversation State',
      '## Turn-by-Turn Reasoning Protocol',
      '## Evidence Selection',
      '## Recommendation Generation',
      '## Korean Response Format',
      '## Completion Criteria',
      '## Final Synthesis Quality Bar',
      '## Final Output Format',
      '## Final Review Gate',
    ]) {
      expect(prompt).toContain(section)
    }
    expect(prompt).toContain('new video topic, reference application scope, application strength')
    expect(prompt).toContain('Never render the `BUKAE 분석 근거`')
    expect(prompt).toContain('one or more of these Korean options')
    expect(prompt).toContain('레퍼런스 영상에서 우선적으로 참고하고 싶은 부분은 무엇인가요?')
    expect(prompt).toContain('01:14')
    expect(prompt).toContain('one question at a time')
    expect(prompt).toContain('exactly one question')
    expect(prompt).toContain('natural Korean')
    expect(prompt).toContain('BUKAE 레퍼런스 인사이트')
    expect(prompt).toContain('Bukae(부캐)를 사용해주셔서 감사합니다.')
    expect(prompt).toContain('진행은 총 5단계입니다.')
    expect(prompt).toContain('이제 질문을 시작하겠습니다. 준비되셨을까요?')
    expect(prompt).toContain('planning question after the first topic question')
    expect(prompt).toContain('| 구간 | 핵심 관찰 | 기대 효과 |')
    expect(prompt).toContain('## 현재까지 정해진 내용')
    expect(prompt).toContain('레퍼런스 영상은')
    expect(prompt).toContain('## First Planning Question')
    expect(prompt).not.toContain('아이폰 17 Pro 사용 후기')
    expect(prompt).toContain('새롭게 만들고 싶은 영상의 주제는 무엇인가요?')
    expect(prompt).toContain('two to four numbered example directions')
    expect(prompt).toContain('relationship, situation, action/reaction structure, or emotional payoff')
    expect(prompt).toContain('one or two relevant scenes or time ranges')
    expect(prompt).toContain('two to four observation fields')
    expect(prompt).toContain('Evidence Selection by Decision')
    expect(prompt).toContain('dialogue structure')
    expect(prompt).toContain('sentence-function sequence')
    expect(prompt).toContain('grammatical frame')
    expect(prompt).toContain('meaning-bearing words')
    expect(prompt).toContain('cumulative user requirements')
    expect(prompt).toContain('two to four concrete application directions')
    expect(prompt).toContain('one option per line')
    expect(prompt).toContain('Markdown blockquote')
    expect(prompt).toContain('[x]')
    expect(prompt).toContain('영상 주제')
    expect(prompt).toContain('대상 시청자')
    expect(prompt).toContain('핵심 메시지')
    expect(prompt).toContain('영상 길이')
    expect(prompt).toContain('출연자와 촬영 환경')
    expect(prompt).toContain('톤과 분위기')
    expect(prompt).toContain('필수 요소')
    expect(prompt).toContain('제외할 요소')
    for (const option of [
      '전체 구조와 연출',
      '스토리 구조와 감정선',
      '촬영 방식과 구도',
      '편집·자막·사운드',
      '특정 장면이나 시간대',
      '낮음 — 레퍼런스의 핵심 원리만 참고',
      '중간 — 흐름·문장 구조·연출 방식을 새 소재로 변주',
      '높음 — 선택한 범위의 구조·문장 리듬·장면 순서를 최대한 활용',
    ]) {
      expect(prompt).toContain(option)
    }
    expect(prompt).not.toContain('잘 모르겠음')
    expect(prompt).toContain('User-confirmed requirements')
    expect(prompt).toContain('selected reference application scope and application strength')
    expect(prompt).toContain('## INTERNAL BUKAE ANALYSIS SOURCE — NEVER RENDER')
    expect(prompt).not.toContain('## BUKAE 분석 근거')
    expect(prompt).toContain('creative interpretation')
    expect(prompt).toContain('priority filter')
    expect(prompt).toContain('레퍼런스를 새 영상에 어느 정도 적용할지 정해주세요.')
    expect(prompt).toContain('Only provide an analysis-based recommendation when the user explicitly asks')
    expect(prompt).toContain('distinctive reference subject matter, wording, and dialogue')
    expect(prompt).toContain('new user topic')
    expect(prompt).toContain('outside the Markdown blockquote')
    expect(prompt).toContain('exactly one Korean question inside it')
    expect(prompt).toContain('hook')
    expect(prompt).toContain('escalation')
    expect(prompt).toContain('payoff/exit bridge')
    expect(prompt).toContain('CTA')
    expect(prompt).toContain('# 최종 영상 기획안')
    expect(prompt).toContain('## 1. 한눈에 보기')
    expect(prompt).toContain('## 4. 구간별 제작안')
    expect(prompt).toContain('## 6. 촬영 체크리스트')
    expect(prompt).toContain('레퍼런스 적용: …')
    expect(prompt).toContain('최종 기획안에 추가로 반영하고 싶은 내용이 있나요?')
    expect(prompt).toContain('explicitly confirms there are no additions')
    expect(prompt).toContain('00:00 - 00:07')
    expect(prompt).toContain('00:07 - 00:14')
    expect(prompt).toContain('00:00 - 00:05')
    expect(prompt).toContain('00:07 - 00:12')
    expect(prompt).toContain('첫 번째 분석 대사')
    expect(prompt).toContain('두 번째 분석 대사')
    expect(prompt).toContain('분석 요약')
    expect(prompt).toContain('도입에서 결론으로 이어지는 흐름')
    expect(prompt).toContain('호기심에서 확신으로')
    for (const key of ['카메라', '구도', '편집', '자막', '배경음악', '효과음', '감정']) {
      expect(prompt).toContain(`### ${key}`)
    }
    for (let index = 0; index < styleKeys.length * 2; index += 1) {
      expect(prompt).toContain(`선택 ${index}:`)
      expect(prompt).toContain(`효과 ${index}:`)
      expect(prompt).toContain(`패턴 ${index}:`)
    }
    expect(prompt).toContain('전체 요약')
    expect(prompt).toContain('시각적 톤')
    expect(prompt).toContain('편집 리듬')
    expect(prompt).toContain('자막 전략')
    expect(prompt).toContain('사운드 전략')
    expect(prompt).toContain('감정 곡선')
    expect(prompt).toContain('전체 대사')
    expect(prompt).toContain('구간별 대사')
    expect(prompt).not.toContain('stage-0')
    expect(prompt).not.toContain('segment-1')
    expect(prompt).not.toContain('scene-0')
    expect(prompt).not.toContain('reference_analysis.v2')
    expect(prompt).not.toMatch(/schemaVersion|sceneIds|화면 비율|aspect ratio|대상 모델/i)
  })
})
