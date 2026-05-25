'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import type { PlanningSetupAnswers } from '@/lib/types/domain'
import { EMPTY_PLANNING_SETUP_ANSWERS } from '@/lib/utils/planningSetupQuery'
import {
  getStoredPlanningSetupAnswers,
  storePlanningSetupAnswers,
} from '@/features/planningSetup/lib/planningSetupAnswerStorage'
import {
  applyPlanningSetupAnswerPatch,
  resolvePlanningSetupFormLoad,
} from '@/features/planningSetup/lib/planningSetupFormState'

export interface PlanningSetupForm {
  answers: PlanningSetupAnswers
  update: (partial: Partial<PlanningSetupAnswers>) => void
}

export function usePlanningSetupForm(
  projectId: string,
  legacyInitialAnswers: PlanningSetupAnswers = EMPTY_PLANNING_SETUP_ANSWERS
): PlanningSetupForm {
  const [answers, setAnswers] = useState<PlanningSetupAnswers>(legacyInitialAnswers)
  const [isLoaded, setIsLoaded] = useState(false)
  const [loadedProjectId, setLoadedProjectId] = useState<string | null>(null)
  const hasUserEditedBeforeLoadRef = useRef(false)

  useEffect(() => {
    hasUserEditedBeforeLoadRef.current = false

    const timeoutId = window.setTimeout(() => {
      const storedAnswers = getStoredPlanningSetupAnswers(projectId)
      const {
        answers: nextAnswers,
        shouldPersistInitialAnswers,
      } = resolvePlanningSetupFormLoad(storedAnswers, legacyInitialAnswers)

      setLoadedProjectId(projectId)
      setIsLoaded(true)

      if (hasUserEditedBeforeLoadRef.current) {
        return
      }

      setAnswers(nextAnswers)

      if (shouldPersistInitialAnswers) {
        storePlanningSetupAnswers(projectId, nextAnswers)
      }
    }, 0)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [legacyInitialAnswers, projectId])

  useEffect(() => {
    if (!isLoaded) return
    if (loadedProjectId !== projectId) return

    storePlanningSetupAnswers(projectId, answers)
  }, [answers, isLoaded, loadedProjectId, projectId])

  const update = useCallback((partial: Partial<PlanningSetupAnswers>) => {
    hasUserEditedBeforeLoadRef.current = true
    setAnswers((prev) => applyPlanningSetupAnswerPatch(prev, partial))
  }, [])

  return { answers, update }
}
