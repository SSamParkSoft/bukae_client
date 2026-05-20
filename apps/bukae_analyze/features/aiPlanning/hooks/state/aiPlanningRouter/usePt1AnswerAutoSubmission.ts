'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useDebouncedValue } from '@/app/_hooks/useDebouncedValue'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { resolveAppError, type ResolvedAppError } from '@/lib/errors/appError'
import { reportOperationalError } from '@/lib/monitoring/clientOperationalReporter'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'
import { submitPt1SlotAnswer } from '@/lib/services/planning'
import type { PlanningQuestion, PlanningSession } from '@/lib/types/domain'
import {
  buildPt1AnswerRequests,
  getUnsavedPt1AnswerRequests,
  hasSavedAllPt1Answers,
  submitPt1AnswerRequests,
} from '../../../lib/pt1AnswerRequests'

const PT1_TEXT_ANSWER_DEBOUNCE_MS = 600

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

interface UsePt1AnswerAutoSubmissionParams {
  projectId: string
  enabled?: boolean
  treatCurrentAnswersAsSaved?: boolean
  questions: PlanningQuestion[]
  selectedAnswers: Record<string, string>
  customAnswers: Record<string, string>
  fieldAnswers: Record<string, Record<string, string>>
  readyForApproval: boolean
  onSessionChange: (nextSession: PlanningSession) => void
}

function shouldReplacePlanningSessionAfterPt1Submission(
  session: PlanningSession
): boolean {
  return (
    session.clarifyingQuestions.length > 0 ||
    session.readyForApproval ||
    Boolean(session.failure)
  )
}

export function usePt1AnswerAutoSubmission({
  projectId,
  enabled = true,
  treatCurrentAnswersAsSaved = false,
  questions,
  selectedAnswers,
  customAnswers,
  fieldAnswers,
  readyForApproval,
  onSessionChange,
}: UsePt1AnswerAutoSubmissionParams) {
  const [saveStatusByQuestionId, setSaveStatusByQuestionId] = useState<Record<string, SaveStatus>>({})
  const [submittedSignatureByQuestionId, setSubmittedSignatureByQuestionId] = useState<Record<string, string>>({})
  const [saveError, setSaveError] = useState<ResolvedAppError | null>(null)
  const isSubmittingAnswersRef = useRef(false)

  const debouncedCustomAnswers = useDebouncedValue(customAnswers, PT1_TEXT_ANSWER_DEBOUNCE_MS)
  const debouncedFieldAnswers = useDebouncedValue(fieldAnswers, PT1_TEXT_ANSWER_DEBOUNCE_MS)

  const answerRequests = useMemo(() => {
    return buildPt1AnswerRequests(questions, {
      selectedAnswers,
      customAnswers: debouncedCustomAnswers,
      fieldAnswers: debouncedFieldAnswers,
    })
  }, [questions, selectedAnswers, debouncedCustomAnswers, debouncedFieldAnswers])
  const currentAnswerSignatureByQuestionId = useMemo(() => (
    Object.fromEntries(
      answerRequests.map(({ questionId, signature }) => [questionId, signature])
    )
  ), [answerRequests])
  const effectiveSubmittedSignatureByQuestionId = treatCurrentAnswersAsSaved
    ? currentAnswerSignatureByQuestionId
    : submittedSignatureByQuestionId

  const hasAnsweredAllQuestions =
    questions.length > 0 && answerRequests.length === questions.length
  const hasSavedAllAnswers =
    hasAnsweredAllQuestions &&
    hasSavedAllPt1Answers(answerRequests, effectiveSubmittedSignatureByQuestionId)
  const hasPendingSave =
    !treatCurrentAnswersAsSaved &&
    Object.values(saveStatusByQuestionId).some((status) => status === 'saving')
  const hasSaveError =
    !treatCurrentAnswersAsSaved &&
    Object.values(saveStatusByQuestionId).some((status) => status === 'error')

  useEffect(() => {
    if (!enabled) {
      return
    }

    if (!hasAnsweredAllQuestions || readyForApproval) {
      return
    }

    if (isSubmittingAnswersRef.current) {
      return
    }

    const unsavedRequests = getUnsavedPt1AnswerRequests(
      answerRequests,
      effectiveSubmittedSignatureByQuestionId
    )

    if (unsavedRequests.length === 0) {
      return
    }

    let cancelled = false
    isSubmittingAnswersRef.current = true

    async function submitAllAnswers() {
      const traceId = createOperationalTraceId('pt1-answer-auto-submit')

      setSaveError(null)
      trackVercelEvent('ai_planning_answer_submitted', {
        projectId,
        feature: 'ai_planning',
        checkPoint: 'pt1_answer_auto_submit',
        flow: 'ai_planning',
        step: 'ai_planning_answer',
        traceId,
        mode: 'pt1',
        answerCount: unsavedRequests.length,
      })

      const latestSession = await submitPt1AnswerRequests({
        projectId,
        requests: unsavedRequests,
        submitAnswer: submitPt1SlotAnswer,
        isCancelled: () => cancelled,
        onQuestionSaving: (questionId) => {
          setSaveStatusByQuestionId((prev) => ({ ...prev, [questionId]: 'saving' }))
        },
        onQuestionSaved: (questionId, signature) => {
          setSubmittedSignatureByQuestionId((prev) => ({ ...prev, [questionId]: signature }))
          setSaveStatusByQuestionId((prev) => ({ ...prev, [questionId]: 'saved' }))
        },
        onQuestionError: (questionId, error) => {
          setSaveStatusByQuestionId((prev) => ({ ...prev, [questionId]: 'error' }))
          setSaveError(resolveAppError(error, 'pt1_answer_save'))
          reportOperationalError(error, {
            eventName: 'ai_planning_answer_failed',
            appErrorContext: 'pt1_answer_save',
            projectId,
            feature: 'ai_planning',
            checkPoint: 'pt1_answer_auto_submit',
            traceId,
            opsProperties: {
              mode: 'pt1',
              questionId,
              answerCount: unsavedRequests.length,
            },
          })
        },
      })

      if (latestSession && !cancelled) {
        trackVercelEvent('ai_planning_answer_succeeded', {
          projectId,
          feature: 'ai_planning',
          checkPoint: 'pt1_answer_auto_submit',
          flow: 'ai_planning',
          step: 'ai_planning_answer',
          traceId,
          mode: 'pt1',
          answerCount: unsavedRequests.length,
        })
      }

      if (
        latestSession &&
        !cancelled &&
        shouldReplacePlanningSessionAfterPt1Submission(latestSession)
      ) {
        onSessionChange(latestSession)
      }
    }

    void submitAllAnswers().finally(() => {
      isSubmittingAnswersRef.current = false
    })

    return () => {
      cancelled = true
    }
  }, [
    answerRequests,
    enabled,
    hasAnsweredAllQuestions,
    onSessionChange,
    projectId,
    readyForApproval,
    effectiveSubmittedSignatureByQuestionId,
  ])

  return {
    hasSavedAllAnswers,
    hasPendingSave,
    hasSaveError,
    saveError,
  }
}
