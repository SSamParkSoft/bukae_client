import type {
  CommonReferenceResultDto,
  IndividualReferenceResultDto,
  ReferenceAnalysisStatusResponseDto,
} from '@/lib/types/api/referenceIntelligence'
import type {
  CommonReferenceResultDto as CommonReferenceResult,
  IndividualReferenceResultDto as IndividualReferenceResult,
} from '@/lib/types/domain/referenceIntelligence'

export function mapIndividualReferenceResult(dto: IndividualReferenceResultDto): IndividualReferenceResult {
  return {
    ...dto,
    summary3Lines: [...dto.summary3Lines] as [string, string, string],
    timeline: dto.timeline.map((moment) => ({ ...moment })),
    frameworkSteps: dto.frameworkSteps.map((step) => ({
      ...step,
      secondaryRoles: [...step.secondaryRoles],
      importantMoments: step.importantMoments.map((moment) => ({ ...moment })),
      techniques: {
        shooting: [...step.techniques.shooting],
        editing: [...step.techniques.editing],
        captions: [...step.techniques.captions],
        sound: [...step.techniques.sound],
      },
      metricExplanations: step.metricExplanations.map((metric) => ({ ...metric })),
    })),
    style: {
      visual: [...dto.style.visual],
      editing: [...dto.style.editing],
      captions: [...dto.style.captions],
      sound: [...dto.style.sound],
      delivery: [...dto.style.delivery],
    },
    lenses: dto.lenses.map((lens) => ({ ...lens, evidence: lens.evidence ? [...lens.evidence] : undefined })),
  }
}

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
