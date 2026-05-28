'use client'

import { useRouter } from 'next/navigation'
import { mapPlanningSetupAnswersToIntakeRequest, validatePlanningSetupAnswers } from '@/features/planningSetup/lib/intakeRequest'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { reportOperationalError } from '@/lib/monitoring/clientOperationalReporter'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'
import { submitIntakeCommand } from '@/lib/services/planning'
import { usePlanningStore } from '@/store/usePlanningStore'
import type { AnalyzeWorkflowRouteState } from '@/features/analyzeWorkflow/hooks/useAnalyzeWorkflowRouteState'
import { buildAnalyzeWorkflowStepPath } from '@/features/analyzeWorkflow/lib/analyzeWorkflowSteps'
import { getPlanningSetupAnswerSnapshot } from '@/features/planningSetup/lib/planningSetupAnswerStorage'
import { getStoredReferenceTemplateDraft } from '@/lib/storage/referenceTemplateStorage'
import {
  hasSubmittedIntake,
  hasCompletedStep,
  markIntakeSubmitted,
  markWorkflowStepCompleted,
} from '@/lib/storage/workflowStepCompletionStorage'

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

    const traceId = createOperationalTraceId('planning-setup-submit')
    const referenceTemplateDraft = getStoredReferenceTemplateDraft(projectId)
    if (referenceTemplateDraft?.selectedCreationMode === 'reference_template') {
      if (referenceTemplateDraft.status !== 'completed' || !referenceTemplateDraft.result) {
        setSubmitError('레퍼런스 템플릿 준비가 완료된 뒤 다음 단계로 이동할 수 있습니다.')
        return
      }

      markWorkflowStepCompleted(projectId, 'planning')
      setSubmitError(null)
      router.push(buildAnalyzeWorkflowStepPath(nextPath, { projectId, generationRequestId }))
      return
    }

    const planningAnswers = getPlanningSetupAnswerSnapshot(projectId)
    const validationError = validatePlanningSetupAnswers(planningAnswers)
    if (validationError) {
      setSubmitError(validationError)
      trackVercelEvent('planning_setup_blocked', {
        projectId,
        feature: 'planning_setup',
        checkPoint: 'planning_setup_submit',
        flow: 'planning_setup',
        step: 'planning_setup_submit',
        traceId,
        errorCategory: 'validation_error',
        appErrorKind: 'invalid_project_state',
        appErrorContext: 'planning_setup_submit',
        retryable: false,
      })
      return
    }

    const nextHref = buildAnalyzeWorkflowStepPath(nextPath, { projectId, generationRequestId })
    if (hasSubmittedIntake(projectId) || hasCompletedStep(projectId, 'planning')) {
      markWorkflowStepCompleted(projectId, 'planning')
      setSubmitError(null)
      trackVercelEvent('planning_setup_submit_succeeded', {
        projectId,
        feature: 'planning_setup',
        checkPoint: 'planning_setup_submit',
        flow: 'planning_setup',
        step: 'planning_setup_submit',
        source: 'planning_setup_cached',
        traceId,
      })
      router.push(nextHref)
      return
    }

    setSubmitting(true)
    setSubmitError(null)
    trackVercelEvent('planning_setup_submit_started', {
      projectId,
      feature: 'planning_setup',
      checkPoint: 'planning_setup_submit',
      flow: 'planning_setup',
      step: 'planning_setup_submit',
      traceId,
    })

    try {
      await submitIntakeCommand(projectId, mapPlanningSetupAnswersToIntakeRequest(planningAnswers))
      markIntakeSubmitted(projectId)
      markWorkflowStepCompleted(projectId, 'planning')
      trackVercelEvent('planning_setup_submit_succeeded', {
        projectId,
        feature: 'planning_setup',
        checkPoint: 'planning_setup_submit',
        flow: 'planning_setup',
        step: 'planning_setup_submit',
        traceId,
      })
      router.push(nextHref)
    } catch (error) {
      const diagnostic = reportOperationalError(error, {
        eventName: 'planning_setup_submit_failed',
        appErrorContext: 'planning_setup_submit',
        projectId,
        feature: 'planning_setup',
        checkPoint: 'planning_setup_submit',
        traceId,
        opsProperties: {
          endpointGroup: 'project_intake',
        },
      })

      setSubmitError(diagnostic.userMessage)
    } finally {
      setSubmitting(false)
    }
  }

  return {
    isSubmittingPlanningSetup,
    submitPlanningSetupOnceAndOpenNextStep,
  }
}
