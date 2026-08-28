import type { ReferenceAnalysisResult } from '@/lib/types/domain/referenceIntelligence'
import { validateReferenceAnalysisTimestamps } from './referenceTimestampValidation'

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
  integratedInterpretation: string
  transcript: string[]
  evidence: Array<{ timecode: string; observation: string }>
  scenes: Array<{
    timecode: string
    subject: string
    action: string
    camera: string
    framing: string
    composition: string
    visibleContent: string
    narrativeFunction: string
    captionSignals: string[]
    audioSignals: string[]
  }>
}

export interface ReferenceReportSummary {
  content: string
  flow: string
  points: string[]
}

export interface ReferenceReportSections {
  summary: ReferenceReportSummary
  transcript: ReferenceReportTranscriptItem[]
  framework: ReferenceReportFrameworkItem[]
}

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
  const summary = {
    content: trimText(result.videoSummary.content),
    flow: trimText(result.videoSummary.flow),
    points: result.videoSummary.threeLineSummary.map(trimText).filter(nonEmpty),
  }

  const transcriptById = new Map(result.transcriptSegments.map((segment) => [segment.id, segment]))
  const sceneById = new Map(result.scenes.map((scene) => [scene.id, scene]))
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
        integratedInterpretation: trimText(stage.integratedInterpretation),
        transcript: stage.transcriptSegmentIds
          .map((segmentId) => trimText(transcriptById.get(segmentId)?.text))
          .filter(nonEmpty),
        evidence: stage.videoEvidence
          .map((evidence) => ({
            timecode: `${formatReferenceTime(evidence.startSec)} - ${formatReferenceTime(evidence.endSec)}`,
            observation: trimText(evidence.observation),
          }))
          .filter((evidence) => nonEmpty(evidence.observation)),
        scenes: stage.sceneIds.flatMap((sceneId) => {
          const scene = sceneById.get(sceneId)
          if (!scene) return []
          return [{
            timecode: `${formatReferenceTime(scene.startSec)} - ${formatReferenceTime(scene.endSec)}`,
            subject: trimText(scene.subject),
            action: trimText(scene.action),
            camera: trimText(scene.camera),
            framing: trimText(scene.framing),
            composition: trimText(scene.composition),
            visibleContent: trimText(scene.visibleContent),
            narrativeFunction: trimText(scene.narrativeFunction),
            captionSignals: scene.captionSignals.map(trimText).filter(nonEmpty),
            audioSignals: scene.audioSignals.map(trimText).filter(nonEmpty),
          }]
        }),
      }

      return item
    })
    .filter((stage) => Boolean(stage.name || stage.role || stage.contentSummary || stage.integratedInterpretation || stage.transcript.length || stage.evidence.length || stage.scenes.length))

  return { summary, transcript, framework }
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
  const hasRenderableSummary = Boolean(
    sections.summary.content
      || sections.summary.flow
      || sections.summary.points.length
  )
  const hasRenderableContent = hasRenderableSummary
    || sections.transcript.length > 0
    || sections.framework.length > 0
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
