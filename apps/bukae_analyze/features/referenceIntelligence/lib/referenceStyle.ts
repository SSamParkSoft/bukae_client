import type { ReferenceObservation } from '@/lib/types/domain/referenceIntelligence'

export function formatReferenceStyleObservation(observation: ReferenceObservation): string {
  return [
    `선택: ${observation.choice}`,
    `효과: ${observation.effect}`,
    `패턴: ${observation.pattern}`,
    `장면 ID: ${observation.sceneIds.join(', ')}`,
  ].join(' · ')
}

export function hasReferenceStyleObservationContent(observation: ReferenceObservation): boolean {
  return Boolean(observation.choice.trim() || observation.effect.trim() || observation.pattern.trim() || observation.sceneIds.length > 0)
}
