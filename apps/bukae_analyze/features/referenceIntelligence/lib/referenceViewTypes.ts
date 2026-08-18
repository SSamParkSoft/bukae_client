import type { ReferenceAnalysisStatusResponseDto, ReferencePlatform } from '@/lib/types/api/referenceIntelligence'
import type { ReferenceAnalysisResult } from '@/lib/types/domain/referenceIntelligence'
import { validateReferenceAnalysisTimestamps } from './referenceTimestampValidation'

export type ReferenceAnalysisResultView = {
  videoSummary: { content: string; flow: string; threeLineSummary: [string, string, string] }
  transcriptSegments: Array<{ id: string; startSec: number; endSec: number; text: string }>
  frameworkStages: Array<{
    id: string
    name: string
    startSec: number
    endSec: number
    contentSummary: string
    transcriptSegmentIds: string[]
    style: Record<string, Array<{ startSec: number; endSec: number; description: string }>>
  }>
  overallStyle: {
    summary: string
    visualTone: string
    editingRhythm: string
    captionStrategy: string
    soundStrategy: string
    emotionalArc: string
  }
}

export type ReferenceAnalysisView = {
  platform: ReferencePlatform
  platformVideoId: string
  durationSec: number | null
  result: ReferenceAnalysisResultView | null
  timestampValidationError: string | null
}

type LegacyReferenceStatus = ReferenceAnalysisStatusResponseDto & {
  platform?: ReferencePlatform
  platformVideoId?: string
  durationSec?: number | null
}

export function toReferenceAnalysisView(status: ReferenceAnalysisStatusResponseDto): ReferenceAnalysisView {
  const rawStatus = status as LegacyReferenceStatus
  const rawResult = status.result as unknown as (ReferenceAnalysisResultView & {
    source?: { platform: ReferencePlatform; platformVideoId: string }
  }) | null
  const durationSec = rawStatus.durationSec ?? null
  const timestampValidation = rawResult
    ? validateReferenceAnalysisTimestamps(rawResult as unknown as ReferenceAnalysisResult, durationSec)
    : { ok: true as const }

  return {
    platform: rawStatus.platform ?? rawResult?.source?.platform ?? 'YOUTUBE',
    platformVideoId: rawStatus.platformVideoId ?? rawResult?.source?.platformVideoId ?? '',
    durationSec,
    result: rawResult,
    timestampValidationError: timestampValidation.ok ? null : timestampValidation.message,
  }
}
