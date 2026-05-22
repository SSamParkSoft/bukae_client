import type { PlanningSession } from '@/lib/types/domain'
import type { Pt1PlanningSnapshot } from './pt1PlanningSnapshotStorage'
import { isPt1PlanningSession } from './pt1PlanningSnapshotStorage'

export function getCachedPt1PlanningSession(
  cachedPlanningSession: PlanningSession | null
): PlanningSession | null {
  return isPt1PlanningSession(cachedPlanningSession)
    ? cachedPlanningSession
    : null
}

export function shouldUseStoredPt1PlanningSnapshot(params: {
  isChatbotMode: boolean
  storedPt1Snapshot: Pt1PlanningSnapshot | null
}): boolean {
  return !params.isChatbotMode && Boolean(params.storedPt1Snapshot)
}

export function resolvePt1PlanningInitialSession(params: {
  shouldUseStoredPt1Snapshot: boolean
  storedPt1Snapshot: Pt1PlanningSnapshot | null
  cachedPt1PlanningSession: PlanningSession | null
}): PlanningSession | null {
  const {
    shouldUseStoredPt1Snapshot,
    storedPt1Snapshot,
    cachedPt1PlanningSession,
  } = params

  return shouldUseStoredPt1Snapshot
    ? storedPt1Snapshot?.session ?? null
    : cachedPt1PlanningSession
}

export function shouldFetchPt1PlanningSession(params: {
  isChatbotMode: boolean
  generationRequestId: string | null
  isStoredSnapshotLoaded: boolean
  shouldUseStoredPt1Snapshot: boolean
}): boolean {
  return (
    !params.isChatbotMode &&
    !params.generationRequestId &&
    params.isStoredSnapshotLoaded &&
    !params.shouldUseStoredPt1Snapshot
  )
}

export function resolveDisplayedPt1PlanningSession(params: {
  isChatbotMode: boolean
  planningSession: PlanningSession | null
  storedPt1Snapshot: Pt1PlanningSnapshot | null
}): PlanningSession | null {
  const {
    isChatbotMode,
    planningSession,
    storedPt1Snapshot,
  } = params

  return isChatbotMode || isPt1PlanningSession(planningSession)
    ? planningSession
    : storedPt1Snapshot?.session ?? null
}

export function isPreparingPt1Questions(params: {
  questionCount: number
  isPlanningSessionLoading: boolean
  isChatbotMode: boolean
  planningSession: PlanningSession | null
  isStoredSnapshotLoaded: boolean
  generationRequestId: string | null
}): boolean {
  const {
    questionCount,
    isPlanningSessionLoading,
    isChatbotMode,
    planningSession,
    isStoredSnapshotLoaded,
    generationRequestId,
  } = params

  return (
    questionCount === 0 &&
    (
      isPlanningSessionLoading ||
      (
        !isChatbotMode &&
        !isPt1PlanningSession(planningSession) &&
        !isStoredSnapshotLoaded
      ) ||
      (Boolean(generationRequestId) && !isStoredSnapshotLoaded)
    )
  )
}
