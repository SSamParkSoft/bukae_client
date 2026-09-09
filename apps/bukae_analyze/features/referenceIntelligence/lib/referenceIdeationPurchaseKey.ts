import type { ReferenceIdeationArtifactType } from '@/lib/types/domain/referenceIdeation'

export function getReferenceIdeationPurchaseKey(identity: string, artifactType: ReferenceIdeationArtifactType): string | null {
  // Store only the retry key, scoped to owner, ideation and artifact.
  try {
    const scope = `bukae_analyze:ideation-artifact:${identity}:${artifactType}`
    const existing = window.sessionStorage.getItem(scope)
    if (existing !== null) return existing.trim() === existing && existing.length > 0 && existing.length <= 128 ? existing : null
    const key = crypto.randomUUID()
    window.sessionStorage.setItem(scope, key)
    return key
  } catch {
    return null
  }
}
