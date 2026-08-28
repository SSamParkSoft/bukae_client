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
    sceneIds: string[]
    transcriptSegmentIds: string[]
    integratedInterpretation: string
    videoEvidence: Array<{
      referenceAnalysisId: string
      frameworkStageId: string
      startSec: number
      endSec: number
      observation: string
    }>
  }>
}

export type ReferenceAnalysisView = {
  platform: ReferencePlatform
  platformVideoId: string
  durationSec: number | null
  result: ReferenceAnalysisResultView | null
  timestampValidationError: string | null
}

export function toReferenceAnalysisView(status: ReferenceAnalysisStatusResponseDto): ReferenceAnalysisView {
  const rawResult = status.result as unknown as ReferenceAnalysisResultView | null
  const durationSec = status.durationSec
  const timestampValidation = rawResult
    ? validateReferenceAnalysisTimestamps(rawResult as unknown as ReferenceAnalysisResult, durationSec)
    : { ok: true as const }

  return {
    platform: status.platform,
    platformVideoId: status.platformVideoId,
    durationSec,
    result: rawResult,
    timestampValidationError: timestampValidation.ok ? null : timestampValidation.message,
  }
}
