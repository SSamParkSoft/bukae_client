// Enable only after the entitlement SQL and backend unlock endpoint are deployed.
export function isReferenceIdeationArtifactUnlockEnabled(): boolean {
  return process.env.NEXT_PUBLIC_REFERENCE_IDEATION_ARTIFACT_UNLOCK_ENABLED === 'true'
}

export const REFERENCE_IDEATION_ARTIFACT_COSTS = { PROMPT: 200, REPORT: 100 } as const
