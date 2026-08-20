import type { ReferenceAnalysisResult } from '@/lib/types/domain/referenceIntelligence'
import { hasReferenceStyleObservationContent } from './referenceStyle'

export const REFERENCE_STYLE_KEYS = [
  'camera',
  'composition',
  'editing',
  'caption',
  'bgm',
  'soundEffects',
  'emotion',
] as const

export type ReferenceTimestampValidationCode =
  | 'DURATION_INVALID'
  | 'TIMESTAMP_INVALID'
  | 'TIMESTAMP_OUT_OF_RANGE'
  | 'TRANSCRIPT_REFERENCE_INVALID'
  | 'TIMESTAMP_CONTENT_INVALID'

export type ReferenceTimestampValidation =
  | { ok: true }
  | { ok: false; code: ReferenceTimestampValidationCode; message: string }

function invalid(code: ReferenceTimestampValidationCode, message: string): ReferenceTimestampValidation {
  return { ok: false, code, message }
}

function validateRange(startSec: number, endSec: number, durationSec: number, label: string): ReferenceTimestampValidation {
  if (!Number.isFinite(startSec) || !Number.isFinite(endSec)) {
    return invalid('TIMESTAMP_INVALID', `${label} timestamp is not finite.`)
  }
  if (startSec < 0 || startSec >= endSec) {
    return invalid('TIMESTAMP_INVALID', `${label} timestamp range is invalid.`)
  }
  if (endSec > durationSec) {
    return invalid('TIMESTAMP_OUT_OF_RANGE', `${label} timestamp exceeds the source duration.`)
  }
  return { ok: true }
}

export function validateReferenceAnalysisTimestamps(
  result: ReferenceAnalysisResult,
  durationSec: number | null | undefined,
): ReferenceTimestampValidation {
  if (durationSec == null || !Number.isFinite(durationSec) || durationSec <= 0 || durationSec > 180) {
    return invalid('DURATION_INVALID', 'The reference duration is unavailable or invalid.')
  }

  const transcriptIds = new Set(result.transcriptSegments.map((segment) => segment.id))
  for (const segment of result.transcriptSegments) {
    const range = validateRange(segment.startSec, segment.endSec, durationSec, `Transcript ${segment.id}`)
    if (!range.ok) return range
    if (!segment.text.trim()) {
      return invalid('TIMESTAMP_CONTENT_INVALID', `Transcript ${segment.id} has no referenced content.`)
    }
  }

  for (const stage of result.frameworkStages) {
    const range = validateRange(stage.startSec, stage.endSec, durationSec, `Framework ${stage.id}`)
    if (!range.ok) return range
    for (const segmentId of stage.transcriptSegmentIds) {
      if (!transcriptIds.has(segmentId)) {
        return invalid('TRANSCRIPT_REFERENCE_INVALID', `Framework ${stage.id} references an unknown transcript segment.`)
      }
    }

    for (const key of REFERENCE_STYLE_KEYS) {
      for (const observation of stage.style[key]) {
        const observationRange = validateRange(observation.startSec, observation.endSec, durationSec, `Framework ${stage.id} ${key}`)
        if (!observationRange.ok) return observationRange
        if (!hasReferenceStyleObservationContent(observation)) {
          return invalid('TIMESTAMP_CONTENT_INVALID', `Framework ${stage.id} ${key} has no referenced content.`)
        }
      }
    }
  }

  return { ok: true }
}
