import type { ReferenceGuideGenerationResponseDto } from '@/lib/types/api/referenceGuideGeneration'
import type { ReferenceGuideGeneration } from '@/lib/types/domain/referenceGuideGeneration'

function parseDate(value: string): Date {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? new Date(0) : date
}

export function mapReferenceGuideGeneration(
  dto: ReferenceGuideGenerationResponseDto,
): ReferenceGuideGeneration {
  return {
    referenceAnalysisId: dto.referenceAnalysisId,
    projectId: dto.projectId,
    generationRequestId: dto.generationRequestId,
    status: dto.status,
    guideArtifact: dto.guideArtifact,
    scriptArtifact: dto.scriptArtifact,
    failure: dto.failure
      ? {
        code: dto.failure.code ?? null,
        message: dto.failure.message ?? null,
        retryable: dto.failure.retryable ?? false,
      }
      : null,
    createdAt: parseDate(dto.createdAt),
    updatedAt: parseDate(dto.updatedAt),
  }
}
