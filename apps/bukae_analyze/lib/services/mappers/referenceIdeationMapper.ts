import type {
  ReferenceIdeationArtifactUseResponseDto,
  ReferenceIdeationHistoryResponseDto,
  ReferenceIdeationResponseDto,
} from '@/lib/types/api/referenceIdeation'
import type {
  ReferenceIdeation,
  ReferenceIdeationArtifactUse,
  ReferenceIdeationHistory,
} from '@/lib/types/domain/referenceIdeation'

export function mapReferenceIdeation(dto: ReferenceIdeationResponseDto): ReferenceIdeation {
  return dto
}

export function mapReferenceIdeationHistory(dto: ReferenceIdeationHistoryResponseDto): ReferenceIdeationHistory {
  return dto
}

export function mapReferenceIdeationArtifactUse(dto: ReferenceIdeationArtifactUseResponseDto): ReferenceIdeationArtifactUse {
  return dto
}
