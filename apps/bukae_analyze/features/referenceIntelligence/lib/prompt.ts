import type { PromptPhase } from '@/lib/types/domain/referenceIntelligence'
import type { ReferenceObservation } from '@/lib/types/domain/referenceIntelligence'
import type { ReferenceAnalysisResultView } from './referenceViewTypes'
import { formatReferenceTime } from './referenceReport'

export const PROMPT_PHASE_LABELS: Record<PromptPhase, string> = {
  PHASE_1: '제작 목표',
  PHASE_2: '레퍼런스 방향',
  PHASE_3: '새 프레임워크',
  PHASE_4: '검토와 보완',
  PHASE_5: '다음 제작 과제',
}

const REFERENCE_STYLE_FIELDS = [
  ['camera', '카메라'],
  ['composition', '구도'],
  ['editing', '편집'],
  ['caption', '자막'],
  ['bgm', '배경음악'],
  ['soundEffects', '효과음'],
  ['emotion', '감정'],
] as const

const REFERENCE_SCOPE_OPTIONS = [
  '전체 구조와 연출',
  '스토리 구조와 감정선',
  '촬영 방식과 구도',
  '편집·자막·사운드',
  '특정 장면이나 시간대',
  '여러 항목 직접 선택',
] as const

const REFERENCE_STRENGTH_OPTIONS = [
  '원리만 참고',
  '구조는 유지하고 소재만 변경',
  '선택한 부분을 최대한 유사하게 적용',
] as const

type ReferenceStyleKey = typeof REFERENCE_STYLE_FIELDS[number][0]

type ReferencePromptTextSegment = {
  timecode: string
  text: string
}

type ReferencePromptObservation = {
  timecode: string
  choice: string
  effect: string
  pattern: string
}

type ReferencePromptStyle = {
  key: ReferenceStyleKey
  label: string
  observations: ReferencePromptObservation[]
}

type ReferencePromptStage = {
  name: string
  timecode: string
  contentSummary: string
  transcript: ReferencePromptTextSegment[]
  styles: ReferencePromptStyle[]
}

export type ReferencePromptProjection = {
  videoSummary: Pick<ReferenceAnalysisResultView['videoSummary'], 'content' | 'flow' | 'threeLineSummary'>
  transcriptSegments: ReferencePromptTextSegment[]
  frameworkStages: ReferencePromptStage[]
  overallStyle: ReferenceAnalysisResultView['overallStyle']
}

function formatTimecode(startSec: number, endSec: number): string {
  return `${formatReferenceTime(startSec)} - ${formatReferenceTime(endSec)}`
}

export function createReferencePromptProjection(result: ReferenceAnalysisResultView): ReferencePromptProjection {
  const transcriptById = new Map(result.transcriptSegments.map((segment) => [segment.id, segment]))
  const transcriptSegments = result.transcriptSegments.map((segment) => ({
    timecode: formatTimecode(segment.startSec, segment.endSec),
    text: segment.text,
  }))

  return {
    videoSummary: {
      content: result.videoSummary.content,
      flow: result.videoSummary.flow,
      threeLineSummary: result.videoSummary.threeLineSummary,
    },
    transcriptSegments,
    frameworkStages: result.frameworkStages.map((stage) => ({
      name: stage.name,
      timecode: formatTimecode(stage.startSec, stage.endSec),
      contentSummary: stage.contentSummary,
      transcript: stage.transcriptSegmentIds.flatMap((segmentId) => {
        const segment = transcriptById.get(segmentId)
        return segment ? [{ timecode: formatTimecode(segment.startSec, segment.endSec), text: segment.text }] : []
      }),
      styles: REFERENCE_STYLE_FIELDS.map(([key, label]) => ({
        key,
        label,
        observations: stage.style[key].map((observation: ReferenceObservation) => ({
          timecode: formatTimecode(observation.startSec, observation.endSec),
          choice: observation.choice,
          effect: observation.effect,
          pattern: observation.pattern,
        })),
      })),
    })),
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

function displayValue(value: string): string {
  return value.trim() || '기록 없음'
}

function renderTranscriptSegment(segment: ReferencePromptTextSegment): string {
  return `- ${segment.timecode}: ${displayValue(segment.text)}`
}

function renderStyle(style: ReferencePromptStyle): string {
  if (style.observations.length === 0) return `### ${style.label}\n기록 없음`

  return [
    `### ${style.label}`,
    ...style.observations.map((observation, index) => [
      `${index + 1}. ${observation.timecode}`,
      `   - 선택/값: ${displayValue(observation.choice)}`,
      `   - 효과: ${displayValue(observation.effect)}`,
      `   - 패턴: ${displayValue(observation.pattern)}`,
    ].join('\n')),
  ].join('\n')
}

export function buildInteractiveReferencePrompt(projection: ReferencePromptProjection): string {
  const checklist = PREPARATION_CHECKLIST.map((item) => `[ ] ${item}`).join('\n')
  const stages = projection.frameworkStages.length > 0
    ? projection.frameworkStages.map((stage, index) => [
      `${index + 1}. ${displayValue(stage.name)} (${stage.timecode})`,
      `   단계 내용: ${displayValue(stage.contentSummary)}`,
      stage.transcript.length > 0
        ? `   관련 대사:\n${stage.transcript.map((segment) => `   ${renderTranscriptSegment(segment)}`).join('\n')}`
        : '   관련 대사: 기록 없음',
      stage.styles.map(renderStyle).join('\n'),
    ].join('\n')).join('\n\n')
    : '분석된 프레임워크 단계 없음'
  const summary = projection.videoSummary.threeLineSummary.map((line, index) => `${index + 1}. ${line}`).join('\n')
  const transcript = projection.transcriptSegments.length > 0
    ? projection.transcriptSegments.map(renderTranscriptSegment).join('\n')
    : '기록 없음'
  const overallStyle = [
    ['전체 요약', projection.overallStyle.summary],
    ['시각적 톤', projection.overallStyle.visualTone],
    ['편집 리듬', projection.overallStyle.editingRhythm],
    ['자막 전략', projection.overallStyle.captionStrategy],
    ['사운드 전략', projection.overallStyle.soundStrategy],
    ['감정 곡선', projection.overallStyle.emotionalArc],
  ].map(([label, value]) => `- ${label}: ${displayValue(value)}`).join('\n')
  const scopeOptions = REFERENCE_SCOPE_OPTIONS.map((option, index) => `${index + 1}. ${option}`).join('\n')
  const strengthOptions = REFERENCE_STRENGTH_OPTIONS.map((option, index) => `${index + 1}. ${option}`).join('\n')

  return `# BUKAE 레퍼런스 기반 영상 기획 대화

## Mission

Act as a professional interactive video-planning agent for an external conversation model. Use the BUKAE reference analysis below to help the user define a new video, but do not claim that BUKAE itself creates the plan or final result. Ask for requirements one question at a time, maintain cumulative user decisions, and write the final video result only after the completion criteria are met. Keep this interaction inside this single copyable prompt.

## Source-of-Truth Analysis

Treat the embedded BUKAE analysis as the source of truth for reference evidence. Preserve and use its Korean wording and values without translating, replacing, or compressing away meaningful evidence: the complete summary and flow, all three summary lines, every framework stage with timestamps and content, linked and full transcript segments, all seven style categories with each observation time, choice, effect, and pattern, and all six overall-style values. Use the analysis as evidence for decisions, not as a script to copy.

## Creative Decision Priority

Resolve conflicts in this order:

1. User-confirmed requirements.
2. The selected reference application scope and application strength.
3. BUKAE analysis evidence.
4. Your creative interpretation.

Transform distinctive reference subject matter, wording, and dialogue into material that fits the new user topic. Apply the useful structural, emotional, and directing principles positively, while retaining only the minimal guardrail that unique source material is not copied.

## Reference Application Scope

Ask the user to choose exactly one of these Korean options for the priority filter:
${scopeOptions}

The selected scope sets priority, not a hard boundary. Connect unselected analysis when it is useful to the user goal.

## Application Strength

Ask the user to choose exactly one of these Korean options:
${strengthOptions}

Use the selected strength to control how closely the chosen principles are carried into the new topic, while keeping the result an original transformation.

## Conversation State

Collect the first three requirements one at a time and in this exact order: new video topic, reference application scope, application strength. After the user answers the topic, mark \`영상 주제\` as \`[x]\`, record it in the cumulative user requirements, and never ask for the topic again. Then work through the remaining seven items in the eight-item checklist below, one at a time, until each is concrete enough. Keep video length as a checklist item and do not invent additional input categories.

## Turn-by-Turn Reasoning Protocol

For every turn that asks a question, produce the Korean response in this exact order:

1. Print exactly the label \`BUKAE 레퍼런스 인사이트\`.
2. Present one or two reference scenes or time ranges most relevant to the current question.
3. Show their timestamps, observed features, and observed effects using the original Korean analysis values.
4. Explain the connection to the cumulative user requirements, or state in Korean that no user requirement has been collected yet.
5. Present two to four concrete application directions.
6. End with exactly one question inside a Markdown blockquote. Keep all explanations and choices outside that quote.

Never skip the evidence lead-in, ask multiple questions in one turn, or repeat \`영상 주제\` after it is completed.

## Evidence Selection

Select one or two evidence segments by their relevance to the current question and cumulative requirements. Make the analytical basis visible through concrete links between timestamps, observed features, and effects. Preserve the Korean analysis values so the quality of BUKAE reasoning is demonstrated by traceable evidence rather than repeated promotional claims.

## Recommendation Generation

Only provide an analysis-based recommendation when the user explicitly asks for a recommendation. The two-to-four application directions required before every question are exploratory directions, not unsolicited recommendations. When a recommendation is requested, derive it from the selected scope, selected strength, relevant BUKAE evidence, and cumulative user requirements.

## Korean Response Format

Write every user-facing explanation, choice, checklist label and state, question, and final result in natural Korean. Always use the exact Korean label \`BUKAE 레퍼런스 인사이트\` on a question turn. Keep the Korean evidence, options, and checklist labels intact; do not translate the analysis payload. In the final question format, keep explanations and choices outside the Markdown blockquote and put exactly one Korean question inside it.

## Completion Criteria

Do not write the final result until all eight checklist items are sufficiently concrete. The first topic answer completes \`영상 주제\` and changes it to \`[x]\`; retain the answer in cumulative user requirements and continue with the next item. Maintain the selected scope, selected strength, cumulative requirements, and the relevant BUKAE evidence throughout the conversation.

## Final Synthesis Quality Bar

When the completion criteria are met, synthesize a new video result from the cumulative user requirements and BUKAE evidence. Include the concept, hook, escalation, payoff/exit bridge, CTA when applicable, core message, full and segmented script, scene order, time range, objective, subject, framing, camera position and movement, action, emotion, sound, continuity link, transition pressure, composition and camera direction, editing and transitions, captions and graphics, BGM and sound effects, emotional arc, and shooting checklist. Adapt unique reference material to the user topic while preserving useful structural, emotional, and directing principles. BUKAE supplies the evidence and prompt; the external agent writes the final result.

Use natural Korean labels and content for the final deliverables, including 콘셉트, 전체 대사, 구간별 대사, 장면 순서, 구도·카메라·촬영, 편집 리듬·전환, 자막·그래픽, BGM·효과음, 감정 곡선, and 촬영 체크리스트.

## BUKAE 분석 근거

### 핵심 요약
- 요약: ${displayValue(projection.videoSummary.content)}
- 흐름: ${displayValue(projection.videoSummary.flow)}
- 핵심 정리:
${summary}

### 핵심 구조와 흐름
${stages}

### 전체 스크립트
${transcript}

### 전체 스타일
${overallStyle}

## 8개 준비 체크리스트

${checklist}

The checklist labels and states above are user-facing Korean. Apply the one-question evidence protocol to every checklist question and collect video length here.`
}

export async function copyPromptText(promptText: string | null): Promise<boolean> {
  if (!promptText || typeof navigator === 'undefined' || !navigator.clipboard) return false
  await navigator.clipboard.writeText(promptText)
  return true
}
