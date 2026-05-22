'use client'

import { useEffect, useMemo } from 'react'
import { useAnalyzeWorkflowStore } from '@/store/useAnalyzeWorkflowStore'
import { usePlanningSession } from '@/features/aiPlanning/hooks/state/usePlanningSession'
import { getAnsweredPt1QuestionIds } from '@/features/aiPlanning/lib/aiPlanningStage'
import {
  isPt1PlanningSession,
  type Pt1PlanningSnapshot,
} from '@/features/aiPlanning/lib/pt1PlanningSnapshotStorage'
import {
  getCachedPt1PlanningSession,
  isPreparingPt1Questions,
  resolveDisplayedPt1PlanningSession,
  resolvePt1PlanningInitialSession,
  shouldFetchPt1PlanningSession,
  shouldUseStoredPt1PlanningSnapshot,
} from '@/features/aiPlanning/lib/pt1PlanningSessionState'
import { useStoredPt1PlanningSnapshot } from '../useStoredPt1PlanningSnapshot'

export function usePt1PlanningSession(params: {
  projectId: string
  isChatbotMode: boolean
  generationRequestId: string | null
}) {
  const {
    projectId,
    isChatbotMode,
    generationRequestId,
  } = params
  const storedPt1SnapshotState = useStoredPt1PlanningSnapshot(projectId)
  const storedPt1Snapshot = storedPt1SnapshotState.snapshot
  const cachedPlanningSession = useAnalyzeWorkflowStore((state) => state.getCachedPlanningSession(projectId))
  const cachePlanningSession = useAnalyzeWorkflowStore((state) => state.cachePlanningSession)
  const cachedPt1PlanningSession = getCachedPt1PlanningSession(cachedPlanningSession)
  const shouldUseStoredSnapshot = shouldUseStoredPt1PlanningSnapshot({
    isChatbotMode,
    storedPt1Snapshot,
  })
  const planningInitialSession = resolvePt1PlanningInitialSession({
    shouldUseStoredPt1Snapshot: shouldUseStoredSnapshot,
    storedPt1Snapshot,
    cachedPt1PlanningSession,
  })
  const shouldFetchPlanningSession = shouldFetchPt1PlanningSession({
    isChatbotMode,
    generationRequestId,
    isStoredSnapshotLoaded: storedPt1SnapshotState.isLoaded,
    shouldUseStoredPt1Snapshot: shouldUseStoredSnapshot,
  })
  const planningSessionState = usePlanningSession(
    projectId,
    planningInitialSession,
    shouldFetchPlanningSession
  )

  useEffect(() => {
    if (!planningSessionState.session) return
    if (!isPt1PlanningSession(planningSessionState.session)) return

    cachePlanningSession(projectId, planningSessionState.session)
  }, [cachePlanningSession, planningSessionState.session, projectId])

  const displayedPlanningSession = resolveDisplayedPt1PlanningSession({
    isChatbotMode,
    planningSession: planningSessionState.session,
    storedPt1Snapshot,
  })

  const questions = useMemo(
    () => displayedPlanningSession?.clarifyingQuestions ?? [],
    [displayedPlanningSession]
  )

  const answeredPt1QuestionIds = useMemo(
    () => getAnsweredPt1QuestionIds(displayedPlanningSession),
    [displayedPlanningSession]
  )

  const isLoadingPt1Questions = isPreparingPt1Questions({
    questionCount: questions.length,
    isPlanningSessionLoading: planningSessionState.isLoading,
    isChatbotMode,
    planningSession: planningSessionState.session,
    isStoredSnapshotLoaded: storedPt1SnapshotState.isLoaded,
    generationRequestId,
  })

  return {
    planningSessionState,
    storedPt1Snapshot: storedPt1Snapshot as Pt1PlanningSnapshot | null,
    questions,
    answeredPt1QuestionIds,
    isLoadingPt1Questions,
  }
}
