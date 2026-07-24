'use client'

import { useCallback, useMemo, useRef, useState } from 'react'
import type { PlanningSession } from '@/lib/types/domain'
import type { ResolvedAppError } from '@/lib/errors/appError'
import {
  FOLLOW_UP_STAGE_MESSAGES,
  type FollowUpStageMessage,
} from '../../lib/followUpChatbot/messages'
import {
  createFinalizedReadyBriefViewModel,
  getFollowUpTranscriptMessages,
  mapFollowUpCurrentQuestion,
  mapFollowUpSessionQuestions,
  type ActiveFollowUpQuestion,
} from '../../lib/followUpChatbot/sessionFlow'
import {
  canFinalizePlanning,
  hasPlanningWorkspaceEntryMessage,
} from '../../lib/planningPredicates'
import type { FinalizedProject } from '../../lib/planningWorkflow'
import type {
  FollowUpChatbotViewModel,
  ReadyBriefViewModel,
} from '../../types/chatbotViewModel'
import { useFinalizePlanningWhenReady } from './followUpChatbot/useFinalizePlanningWhenReady'
import { useFollowUpChatHistory } from './followUpChatbot/useFollowUpChatHistory'
import { useMountedRef } from './followUpChatbot/useMountedRef'
import { usePollNextFollowUpQuestion } from './followUpChatbot/usePollNextFollowUpQuestion'
import { useRefreshPlanningSessionOnChatbotEntry } from './followUpChatbot/useRefreshPlanningSessionOnChatbotEntry'
import { useSubmitFollowUpAnswer } from './followUpChatbot/useSubmitFollowUpAnswer'
import { useSyncInitialPlanningSession } from './followUpChatbot/useSyncInitialPlanningSession'

interface UseFollowUpChatbotParams {
  projectId: string
  initialSession: PlanningSession | null
  enabled: boolean
  chatbotEntryHandoffId: string | null
  onSessionChange?: (nextSession: PlanningSession) => void
}

function shouldDeferInitialChatbotSession(
  initialSession: PlanningSession | null,
  chatbotEntryHandoffId: string | null
): boolean {
  if (!initialSession || !chatbotEntryHandoffId) return false

  const planningMode = initialSession.planningMode?.toLowerCase() ?? ''

  return (
    planningMode.includes('pt1') &&
    !initialSession.readyForApproval &&
    !hasPlanningWorkspaceEntryMessage(initialSession)
  )
}

/** 후속 질문 챗봇의 전체 상태와 동작을 조립하는 최상위 오케스트레이션 훅. */
export function useFollowUpChatbot({
  projectId,
  initialSession,
  enabled,
  chatbotEntryHandoffId,
  onSessionChange,
}: UseFollowUpChatbotParams): FollowUpChatbotViewModel {
  const resolvedInitialSession = shouldDeferInitialChatbotSession(
    initialSession,
    chatbotEntryHandoffId
  )
    ? null
    : initialSession
  const [session, setSession] = useState<PlanningSession | null>(
    resolvedInitialSession
  )
  const [questionQueue, setQuestionQueue] = useState<ActiveFollowUpQuestion[]>(
    () => mapFollowUpSessionQuestions(resolvedInitialSession)
  )
  const [answer, setAnswer] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isComplete, setIsComplete] = useState(false)
  const [readyBrief, setReadyBrief] = useState<ReadyBriefViewModel | null>(null)
  const [stageMessage, setStageMessage] = useState<FollowUpStageMessage>(FOLLOW_UP_STAGE_MESSAGES.waitingQuestion)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [finalizeError, setFinalizeError] = useState<ResolvedAppError | null>(null)

  const isPollingRef = useRef(false)
  const isFinalizingRef = useRef(false)
  const isInitialRefreshRef = useRef(false)
  const refreshedProjectIdRef = useRef<string | null>(null)
  const appliedSessionRef = useRef<PlanningSession | null>(null)
  const isMountedRef = useMountedRef()

  const currentQuestion = useMemo(() => (
    questionQueue[0] ?? null
  ), [questionQueue])
  const currentQuestions = useMemo(
    () => mapFollowUpCurrentQuestion(currentQuestion),
    [currentQuestion]
  )
  const canFinalizeCurrentPlanning = canFinalizePlanning(session)
  const isReadyForApproval = Boolean(session?.readyForApproval)
  const isRevising = session?.planningMode === 'revise'

  const serverTranscriptMessages = useMemo(
    () => getFollowUpTranscriptMessages(session),
    [session]
  )

  const {
    chatHistory,
    appendChatMessages,
    appendReadyBriefMessage,
    removeReadyBriefMessages,
  } = useFollowUpChatHistory({
    projectId,
    enabled,
    serverTranscriptMessages,
    currentQuestion,
    isSubmitting,
    readyBrief,
    errorMessage,
    stageMessage,
  })

  const applySession = useCallback((nextSession: PlanningSession) => {
    const nextQuestions = mapFollowUpSessionQuestions(nextSession)

    appliedSessionRef.current = nextSession
    setSession(nextSession)
    if (nextQuestions.length > 0) {
      setIsComplete(false)
      setReadyBrief(null)
      removeReadyBriefMessages()
    }
    onSessionChange?.(nextSession)
  }, [onSessionChange, removeReadyBriefMessages])

  const applyFinalizedProject = useCallback((finalizedProject: FinalizedProject) => {
    if (!isMountedRef.current) return

    const nextReadyBrief = createFinalizedReadyBriefViewModel(finalizedProject)
    setQuestionQueue([])
    setErrorMessage(null)
    setFinalizeError(null)
    setReadyBrief(nextReadyBrief)
    setStageMessage(FOLLOW_UP_STAGE_MESSAGES.readyBrief)
    setIsComplete(true)
    appendReadyBriefMessage(nextReadyBrief)
  }, [appendReadyBriefMessage, isMountedRef])

  const dismissFinalizeError = useCallback(() => {
    setFinalizeError(null)
    setErrorMessage(null)
  }, [])

  const submitCurrentAnswer = useSubmitFollowUpAnswer({
    projectId,
    enabled,
    answer,
    currentQuestion,
    isSubmitting,
    appendChatMessages,
    applySession,
    applyFinalizedProject,
    setAnswer,
    setQuestionQueue,
    setIsSubmitting,
    setStageMessage,
    setErrorMessage,
  })

  useSyncInitialPlanningSession({
    enabled,
    initialSession: resolvedInitialSession,
    appliedSessionRef,
    setSession,
    setQuestionQueue,
  })

  useRefreshPlanningSessionOnChatbotEntry({
    enabled,
    projectId,
    chatbotEntryHandoffId,
    refreshedProjectIdRef,
    isInitialRefreshRef,
    isMountedRef,
    applySession,
    applyFinalizedProject,
    setQuestionQueue,
    setErrorMessage,
  })

  usePollNextFollowUpQuestion({
    enabled,
    projectId,
    currentQuestion,
    canFinalizeCurrentPlanning,
    isComplete,
    isReadyForApproval,
    isRevising,
    isInitialRefreshRef,
    isPollingRef,
    isFinalizingRef,
    applySession,
    applyFinalizedProject,
    setQuestionQueue,
    setIsSubmitting,
    setStageMessage,
    setErrorMessage,
  })

  useFinalizePlanningWhenReady({
    enabled,
    projectId,
    session,
    currentQuestion,
    canFinalizeCurrentPlanning,
    isComplete,
    isReadyForApproval,
    isFinalizingRef,
    isMountedRef,
    applyFinalizedProject,
    setIsSubmitting,
    setStageMessage,
    setErrorMessage,
    setFinalizeError,
  })

  return useMemo((): FollowUpChatbotViewModel => ({
    messages: chatHistory,
    currentQuestions,
    readyBrief,
    errorMessage,
    finalizeError,
    answer,
    isSubmitting,
    isComplete,
    onAnswerChange: (value: string) => setAnswer(value),
    onSubmit: submitCurrentAnswer,
    dismissFinalizeError,
  }), [
    answer,
    currentQuestions,
    errorMessage,
    finalizeError,
    isComplete,
    isSubmitting,
    readyBrief,
    submitCurrentAnswer,
    chatHistory,
    dismissFinalizeError,
  ])
}
