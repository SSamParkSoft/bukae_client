import type { ReferenceAnalysisStatusResponseDto, ReferencePlatform } from '@/lib/types/api/referenceIntelligence'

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
  result: ReferenceAnalysisResultView | null
}

type LegacyReferenceStatus = ReferenceAnalysisStatusResponseDto & {
  platform?: ReferencePlatform
  platformVideoId?: string
}

export function toReferenceAnalysisView(status: ReferenceAnalysisStatusResponseDto): ReferenceAnalysisView {
  const rawStatus = status as LegacyReferenceStatus
  const rawResult = status.result as unknown as (ReferenceAnalysisResultView & {
    source?: { platform: ReferencePlatform; platformVideoId: string }
  }) | null

  return {
    platform: rawStatus.platform ?? rawResult?.source?.platform ?? 'YOUTUBE',
    platformVideoId: rawStatus.platformVideoId ?? rawResult?.source?.platformVideoId ?? '',
    result: rawResult,
  }
}
