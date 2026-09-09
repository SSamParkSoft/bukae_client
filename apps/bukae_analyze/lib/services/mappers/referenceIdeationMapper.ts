import type {
  ReferenceIdeationArtifactUnlockResponseDto,
  ReferenceIdeationHistoryResponseDto,
  ReferenceIdeationResponseDto,
} from '@/lib/types/api/referenceIdeation'
import type {
  ReferenceIdeation,
  ReferenceIdeationArtifactUnlock,
  ReferenceIdeationHistory,
} from '@/lib/types/domain/referenceIdeation'

export function mapReferenceIdeation(dto: ReferenceIdeationResponseDto): ReferenceIdeation {
  return dto
}

export function mapReferenceIdeationHistory(dto: ReferenceIdeationHistoryResponseDto): ReferenceIdeationHistory {
  return dto
}

export function mapReferenceIdeationArtifactUnlock(dto: ReferenceIdeationArtifactUnlockResponseDto): ReferenceIdeationArtifactUnlock {
  return dto
}
