import { referenceFailureMessage } from '@/lib/errors/referenceFailure'
import type {
  CommonReferenceResultDto,
  ReferenceAnalysisResultDto,
  ReferenceAnalysisStatusResponseDto,
} from '@/lib/types/api/referenceIntelligence'
import type {
  CommonReferenceResultDto as CommonReferenceResult,
  ReferenceAnalysis,
  ReferenceAnalysisResult,
} from '@/lib/types/domain/referenceIntelligence'

export function mapIndividualReferenceResult(dto: ReferenceAnalysisResultDto): ReferenceAnalysisResult {
  return {
    ...dto,
    videoSummary: {
      ...dto.videoSummary,
      threeLineSummary: [...dto.videoSummary.threeLineSummary] as [string, string, string],
    },
    transcriptSegments: dto.transcriptSegments.map((segment) => ({ ...segment })),
    scenes: dto.scenes.map((scene) => ({
      ...scene,
      captionSignals: [...scene.captionSignals],
      audioSignals: [...scene.audioSignals],
    })),
    frameworkStages: dto.frameworkStages.map((stage) => ({
      ...stage,
      sceneIds: [...stage.sceneIds],
      transcriptSegmentIds: [...stage.transcriptSegmentIds],
      videoEvidence: stage.videoEvidence.map((evidence) => ({ ...evidence })),
    })),
  }
}

export function mapReferenceAnalysis(dto: ReferenceAnalysisStatusResponseDto): ReferenceAnalysis {
  return {
    ...dto,
    failure: dto.failure ? { ...dto.failure, message: referenceFailureMessage(dto.failure.code) } : null,
    result: dto.result ? mapIndividualReferenceResult(dto.result) : null,
  }
}

/* Keep the common mapper in this file because its saved-result contract is separate. */
export function mapCommonReferenceResult(dto: CommonReferenceResultDto): CommonReferenceResult {
  return {
    ...dto,
    sourceIds: [...dto.sourceIds],
    insights: dto.insights.map((insight) => ({
      ...insight,
      creativeRecombination: {
        ...insight.creativeRecombination,
        elements: insight.creativeRecombination.elements.map((element) => ({
          ...element,
          evidenceRef: { ...element.evidenceRef },
        })),
      },
      evidence: insight.evidence.map((evidence) => ({
        ...evidence,
        evidenceRef: { ...evidence.evidenceRef },
      })),
      ...(insight.externalEvidence === undefined
        ? {}
        : { externalEvidence: insight.externalEvidence === null ? null : insight.externalEvidence.map((evidence) => ({
          ...evidence,
          grounding: {
            ...evidence.grounding,
            evidenceRefs: evidence.grounding.evidenceRefs.map((evidenceRef) => ({ ...evidenceRef })),
          },
        })) }),
    })),
  }
}

export function mapReferenceStatus(
  dto: ReferenceAnalysisStatusResponseDto
): { status: ReferenceAnalysisStatusResponseDto['status']; failure: ReferenceAnalysisStatusResponseDto['failure'] } {
  return { status: dto.status, failure: dto.failure ? { ...dto.failure, message: referenceFailureMessage(dto.failure.code) } : null }
}
