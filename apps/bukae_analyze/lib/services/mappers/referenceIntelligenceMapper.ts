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
      style: {
        camera: stage.style.camera.map((observation) => ({ ...observation })),
        composition: stage.style.composition.map((observation) => ({ ...observation })),
        editing: stage.style.editing.map((observation) => ({ ...observation })),
        caption: stage.style.caption.map((observation) => ({ ...observation })),
        bgm: stage.style.bgm.map((observation) => ({ ...observation })),
        soundEffects: stage.style.soundEffects.map((observation) => ({ ...observation })),
        emotion: stage.style.emotion.map((observation) => ({ ...observation })),
      },
    })),
    overallStyle: { ...dto.overallStyle },
  }
}

export function mapReferenceAnalysis(dto: ReferenceAnalysisStatusResponseDto): ReferenceAnalysis {
  return {
    ...dto,
    result: dto.result ? mapIndividualReferenceResult(dto.result) : null,
  }
}

/* Keep the common mapper in this file because its saved-result contract is separate. */
export function mapCommonReferenceResult(dto: CommonReferenceResultDto): CommonReferenceResult {
  return {
    ...dto,
    sourceIds: [...dto.sourceIds],
    patterns: dto.patterns.map((pattern) => ({
      ...pattern,
      sourceIds: [...pattern.sourceIds],
      techniqueCombinations: [...pattern.techniqueCombinations],
      contexts: [...pattern.contexts],
    })),
    alternatives: dto.alternatives.map((alternative) => ({
      ...alternative,
      sourceIds: [...alternative.sourceIds],
      techniques: [...alternative.techniques],
    })),
    sourceSummaries: dto.sourceSummaries.map((summary) => ({
      ...summary,
      summary3Lines: [...summary.summary3Lines] as [string, string, string],
      frameworkTree: summary.frameworkTree.map((node) => ({ ...node })),
    })),
  }
}

export function mapReferenceStatus(
  dto: ReferenceAnalysisStatusResponseDto
): { status: ReferenceAnalysisStatusResponseDto['status']; failure: ReferenceAnalysisStatusResponseDto['failure'] } {
  return { status: dto.status, failure: dto.failure }
}
