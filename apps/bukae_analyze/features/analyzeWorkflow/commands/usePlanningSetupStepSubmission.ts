'use client'

import { useRouter } from 'next/navigation'
import { mapPlanningSetupAnswersToIntakeRequest, validatePlanningSetupAnswers } from '@/features/planningSetup/lib/intakeRequest'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { resolveAppError } from '@/lib/errors/appError'
import { submitIntakeCommand } from '@/lib/services/planning'
import { usePlanningStore } from '@/store/usePlanningStore'
import type { AnalyzeWorkflowRouteState } from '@/features/analyzeWorkflow/hooks/useAnalyzeWorkflowRouteState'
import { buildAnalyzeWorkflowStepPath } from '@/features/analyzeWorkflow/lib/analyzeWorkflowSteps'
import { getPlanningSetupAnswerSnapshot } from '@/features/planningSetup/lib/planningSetupAnswerStorage'
import {
  hasSubmittedIntake,
  hasCompletedStep,
  markIntakeSubmitted,
  markWorkflowStepCompleted,
} from '@/lib/storage/workflowStepCompletionStorage'

function getPlanningSetupSubmitErrorMessage(error: unknown): string {
  return resolveAppError(error, 'planning_setup_submit').message
}

export interface PlanningSetupStepSubmissionState {
  isSubmittingPlanningSetup: boolean
  submitPlanningSetupOnceAndOpenNextStep: (nextPath: string) => Promise<void>
}

export function usePlanningSetupStepSubmission(
  routeState: AnalyzeWorkflowRouteState
): PlanningSetupStepSubmissionState {
  const router = useRouter()
  const { projectId, generationRequestId } = routeState
  const isSubmittingPlanningSetup = usePlanningStore((state) => state.isSubmitting)
  const setSubmitting = usePlanningStore((state) => state.setSubmitting)
  const setSubmitError = usePlanningStore((state) => state.setSubmitError)

  async function submitPlanningSetupOnceAndOpenNextStep(nextPath: string) {
    if (!projectId || isSubmittingPlanningSetup) return

    const planningAnswers = getPlanningSetupAnswerSnapshot(projectId)
    const validationError = validatePlanningSetupAnswers(planningAnswers)
    if (validationError) {
      setSubmitError(validationError)
      trackVercelEvent('planning_setup_blocked', {
        projectId,
        flow: 'planning_setup',
        step: 'planning_setup_submit',
        errorCategory: 'validation_error',
      })
      return
    }

    const nextHref = buildAnalyzeWorkflowStepPath(nextPath, { projectId, generationRequestId })
    if (hasSubmittedIntake(projectId) || hasCompletedStep(projectId, 'planning')) {
      markWorkflowStepCompleted(projectId, 'planning')
      setSubmitError(null)
      trackVercelEvent('planning_setup_submit_succeeded', {
        projectId,
        flow: 'planning_setup',
        step: 'planning_setup_submit',
        source: 'planning_setup_cached',
      })
      router.push(nextHref)
      return
    }

    setSubmitting(true)
    setSubmitError(null)
    trackVercelEvent('planning_setup_submit_started', {
      projectId,
      flow: 'planning_setup',
      step: 'planning_setup_submit',
    })

    try {
      await submitIntakeCommand(projectId, mapPlanningSetupAnswersToIntakeRequest(planningAnswers))
      markIntakeSubmitted(projectId)
      markWorkflowStepCompleted(projectId, 'planning')
      trackVercelEvent('planning_setup_submit_succeeded', {
        projectId,
        flow: 'planning_setup',
        step: 'planning_setup_submit',
      })
      router.push(nextHref)
    } catch (error) {
      setSubmitError(getPlanningSetupSubmitErrorMessage(error))
      trackVercelEvent('planning_setup_submit_failed', {
        projectId,
        flow: 'planning_setup',
        step: 'planning_setup_submit',
        errorCategory: 'unknown',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return {
    isSubmittingPlanningSetup,
    submitPlanningSetupOnceAndOpenNextStep,
  }
}
