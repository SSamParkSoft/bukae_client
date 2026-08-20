import type { ReferenceAnalysisResult } from '@/lib/types/domain/referenceIntelligence'
import { validateReferenceAnalysisTimestamps } from './referenceTimestampValidation'
import { hasReferenceStyleObservationContent } from './referenceStyle'

export interface ReferenceReportInput {
  title: string | null
  sourceUrl: string | null
  memo: string | null
  durationSec: number | null
  result: ReferenceAnalysisResult | null
}

export interface ReferenceReportData {
  title: string
  sourceUrl: string
  memo: string | null
  durationSec: number
  result: ReferenceAnalysisResult
}

export type ReferenceReportValidationCode =
  | 'SOURCE_URL_REQUIRED'
  | 'SOURCE_URL_INVALID'
  | 'DURATION_REQUIRED'
  | 'RESULT_TIMESTAMP_INVALID'
  | 'RESULT_REQUIRED'
  | 'RESULT_CONTENT_REQUIRED'

export type ReferenceReportValidation =
  | { ok: true; data: ReferenceReportData }
  | { ok: false; code: ReferenceReportValidationCode; message: string }

export interface ReferenceReportTranscriptItem {
  timecode: string
  text: string
}

export interface ReferenceReportFrameworkItem {
  timecode: string
  name: string
  role: string
  contentSummary: string
  transcript: string[]
}

export interface ReferenceReportStyleItem {
  label: string
  values: string[]
  observations?: ReferenceReportStyleObservation[]
}

export interface ReferenceReportStyleObservation {
  categoryLabel: string
  timecode: string
  choice: string
  effect: string
  pattern: string
}

export interface ReferenceReportSections {
  summary: string[]
  transcript: ReferenceReportTranscriptItem[]
  framework: ReferenceReportFrameworkItem[]
  style: ReferenceReportStyleItem[]
}

const OVERALL_STYLE_FIELDS = [
  ['summary', '전체 요약'],
  ['visualTone', '시각적 톤'],
  ['editingRhythm', '편집 리듬'],
  ['captionStrategy', '자막 전략'],
  ['soundStrategy', '사운드 전략'],
  ['emotionalArc', '감정 곡선'],
] as const

const STAGE_STYLE_FIELDS = [
  ['camera', '카메라'],
  ['composition', '구도'],
  ['editing', '편집'],
  ['caption', '자막'],
  ['bgm', '배경음악'],
  ['soundEffects', '효과음'],
  ['emotion', '감정'],
] as const

function trimText(value: string | null | undefined): string {
  return value?.trim() ?? ''
}

function nonEmpty(value: string): boolean {
  return value.length > 0
}

export function formatReferenceTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) throw new RangeError('Reference timestamp must be a finite non-negative number')
  const wholeSeconds = Math.floor(seconds)
  const minutes = String(Math.floor(wholeSeconds / 60)).padStart(2, '0')
  const remainder = String(wholeSeconds % 60).padStart(2, '0')
  const fraction = String(seconds).split('.')[1]
  return `${minutes}:${remainder}${fraction ? `.${fraction}` : ''}`
}

export function buildReferenceReportSections(result: ReferenceAnalysisResult): ReferenceReportSections {
  const summary = [
    result.videoSummary.content,
    result.videoSummary.flow,
    ...result.videoSummary.threeLineSummary,
  ].map(trimText).filter(nonEmpty)

  const transcriptById = new Map(result.transcriptSegments.map((segment) => [segment.id, segment]))
  const transcript = result.transcriptSegments
    .map((segment) => ({
      timecode: `${formatReferenceTime(segment.startSec)} - ${formatReferenceTime(segment.endSec)}`,
      text: trimText(segment.text),
    }))
    .filter((segment) => nonEmpty(segment.text))

  const framework = result.frameworkStages
    .map((stage) => {
      const item = {
        timecode: `${formatReferenceTime(stage.startSec)} - ${formatReferenceTime(stage.endSec)}`,
        name: trimText(stage.name),
        role: trimText(stage.role),
        contentSummary: trimText(stage.contentSummary),
        transcript: stage.transcriptSegmentIds
          .map((segmentId) => trimText(transcriptById.get(segmentId)?.text))
          .filter(nonEmpty),
      }

      return item
    })
    .filter((stage) => Boolean(stage.name || stage.role || stage.contentSummary || stage.transcript.length))

  const style: ReferenceReportStyleItem[] = []
  const overallStyleValues = OVERALL_STYLE_FIELDS
    .map(([key, label]) => ({ label, value: trimText(result.overallStyle[key]) }))
    .filter((item) => nonEmpty(item.value))
    .map((item) => `${item.label}: ${item.value}`)

  if (overallStyleValues.length > 0) {
    style.push({ label: '전체 스타일', values: overallStyleValues })
  }

  for (const stage of result.frameworkStages) {
    const observations = STAGE_STYLE_FIELDS.flatMap(([key, categoryLabel]) => stage.style[key].map((observation) => ({ observation, categoryLabel })))
      .filter(({ observation }) => hasReferenceStyleObservationContent(observation))
      .map(({ observation, categoryLabel }) => ({
        categoryLabel,
        timecode: `${formatReferenceTime(observation.startSec)} - ${formatReferenceTime(observation.endSec)}`,
        choice: trimText(observation.choice),
        effect: trimText(observation.effect),
        pattern: trimText(observation.pattern),
      }))
    if (observations.length > 0) {
      style.push({ label: `${trimText(stage.name) || '프레임워크 단계'} 스타일`, values: [], observations })
    }
  }

  return { summary, transcript, framework, style }
}

export function validateReferenceReportInput(input: ReferenceReportInput): ReferenceReportValidation {
  const title = trimText(input.title) || '제목없음'

  const sourceUrl = trimText(input.sourceUrl)
  if (!sourceUrl) {
    return { ok: false, code: 'SOURCE_URL_REQUIRED', message: '레퍼런스 URL이 없어 PDF를 만들 수 없습니다.' }
  }

  try {
    new URL(sourceUrl)
  } catch {
    return { ok: false, code: 'SOURCE_URL_INVALID', message: '레퍼런스 URL을 확인할 수 없어 PDF를 만들 수 없습니다.' }
  }

  if (!input.result) {
    return { ok: false, code: 'RESULT_REQUIRED', message: '분석 결과가 없어 PDF를 만들 수 없습니다.' }
  }

  if (input.durationSec == null) {
    return { ok: false, code: 'DURATION_REQUIRED', message: '레퍼런스 영상 길이가 없어 PDF를 만들 수 없습니다.' }
  }

  const timestampValidation = validateReferenceAnalysisTimestamps(input.result, input.durationSec)
  if (!timestampValidation.ok) {
    return { ok: false, code: 'RESULT_TIMESTAMP_INVALID', message: '분석 결과의 타임스탬프를 검증하지 못해 PDF를 만들 수 없습니다.' }
  }

  const sections = buildReferenceReportSections(input.result)
  const hasRenderableContent = sections.summary.length > 0
    || sections.transcript.length > 0
    || sections.framework.length > 0
    || sections.style.length > 0
  if (!hasRenderableContent) {
    return { ok: false, code: 'RESULT_CONTENT_REQUIRED', message: '표시할 분석 결과가 없어 PDF를 만들 수 없습니다.' }
  }

  return {
    ok: true,
    data: {
      title,
      sourceUrl,
      memo: trimText(input.memo) || null,
      durationSec: input.durationSec,
      result: input.result,
    },
  }
}
