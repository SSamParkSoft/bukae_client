'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { resolveAppError, type ResolvedAppError } from '@/lib/errors/appError'
import { reportOperationalError } from '@/lib/monitoring/clientOperationalReporter'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'
import { invalidateCreditSummary } from '@/lib/services/creditQuery'
import { startGenerationFromCommand } from '@/lib/services/generations'
import { buildAnalyzeWorkflowStepPath } from '@/features/analyzeWorkflow/lib/analyzeWorkflowSteps'
import { markWorkflowStepCompleted } from '@/lib/storage/workflowStepCompletionStorage'
import {
  getStoredGenerationRequestId,
  getStoredProjectPlatformType,
  storeGenerationRequestId,
} from '@/lib/storage/generationRequestStorage'
import {
  buildReferenceTemplateGenerationPayload,
  getStoredReferenceTemplateDraft,
} from '@/lib/storage/referenceTemplateStorage'
import type { Generation } from '@/lib/types/domain'

export interface ShootingGuideGenerationBootstrapState {
  activeGenerationRequestId: string | null
  storedGenerationRequestId: string | null
  activeGenerationStartError: ResolvedAppError | null
}

export function useShootingGuideGenerationBootstrap(params: {
  projectId: string | null
  briefVersionId: string | null
  generationRequestId: string | null
  initialGeneration: Generation | null
}): ShootingGuideGenerationBootstrapState {
  const {
    projectId,
    briefVersionId,
    generationRequestId,
    initialGeneration,
  } = params
  const router = useRouter()
  const queryClient = useQueryClient()
  const [storedGenerationRequestId] = useState<string | null>(() => getStoredGenerationRequestId(projectId))
  const [startedGenerationRequestId, setStartedGenerationRequestId] = useState<string | null>(null)
  const [generationStartError, setGenerationStartError] = useState<{
    key: string
    error: ResolvedAppError
  } | null>(null)
  const startingGenerationKeyRef = useRef<string | null>(null)
  const isMountedRef = useRef(false)
  const generationStartKeyRef = useRef<string | null>(null)
  const activeGenerationRequestId = generationRequestId ?? startedGenerationRequestId ?? storedGenerationRequestId
  const activeGenerationStartKey = projectId && briefVersionId
    ? `${projectId}:${briefVersionId}`
    : null
  const activeGenerationStartError = generationStartError?.key === activeGenerationStartKey
    ? generationStartError.error
    : null

  useEffect(() => {
    isMountedRef.current = true

    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (!initialGeneration) return

    storeGenerationRequestId(
      projectId,
      activeGenerationRequestId,
      initialGeneration.briefVersionId
    )
  }, [
    activeGenerationRequestId,
    initialGeneration,
    projectId,
  ])

  useEffect(() => {
    if (generationRequestId) return
    if (!storedGenerationRequestId || !projectId) return

    router.replace(buildAnalyzeWorkflowStepPath('/shooting-guide', {
      projectId,
      generationRequestId: storedGenerationRequestId,
    }))
  }, [generationRequestId, storedGenerationRequestId, projectId, router])

  useEffect(() => {
    const generationStartKey = projectId && briefVersionId && !activeGenerationRequestId
      ? `${projectId}:${briefVersionId}`
      : null
    generationStartKeyRef.current = generationStartKey
    if (!projectId || !briefVersionId || !generationStartKey) return

    if (startingGenerationKeyRef.current === generationStartKey) return
    startingGenerationKeyRef.current = generationStartKey
    const traceId = createOperationalTraceId('generation-start')
    const referenceTemplate = buildReferenceTemplateGenerationPayload(
      getStoredReferenceTemplateDraft(projectId)
    )
    const platformType = getStoredProjectPlatformType(projectId)
    const generationRequest = platformType
      ? startGenerationFromCommand(projectId, {
        briefVersionId,
        platformType,
        generationMode: 'single',
        variantCount: 1,
        ...(referenceTemplate
          ? {
            selectedCreationMode: 'reference_template',
            referenceTemplate,
          }
          : {}),
      })
      : Promise.reject(new Error('생성 플랫폼 정보가 없습니다.'))

    void generationRequest
      .then((generation) => {
        void invalidateCreditSummary(queryClient)
        storeGenerationRequestId(
          projectId,
          generation.generationRequestId,
          generation.briefVersionId ?? briefVersionId
        )
        markWorkflowStepCompleted(projectId, 'generation')
        trackVercelEvent('generation_started', {
          projectId,
          source: 'shooting_guide_bootstrap',
          feature: 'generation',
          checkPoint: 'generation_start',
          flow: 'shooting_guide',
          step: 'shooting_guide_generation',
          traceId,
          mode: 'single',
        })

        if (!isMountedRef.current || generationStartKeyRef.current !== generationStartKey) return

        setStartedGenerationRequestId(generation.generationRequestId)
        router.replace(buildAnalyzeWorkflowStepPath('/shooting-guide', {
          projectId,
          generationRequestId: generation.generationRequestId,
        }))
      })
      .catch((error) => {
        if (!isMountedRef.current || generationStartKeyRef.current !== generationStartKey) return
        const recoveredGenerationRequestId = getStoredGenerationRequestId(projectId, briefVersionId)
        if (recoveredGenerationRequestId) {
          setStartedGenerationRequestId(recoveredGenerationRequestId)
          router.replace(buildAnalyzeWorkflowStepPath('/shooting-guide', {
            projectId,
            generationRequestId: recoveredGenerationRequestId,
          }))
          return
        }

        const appError = resolveAppError(error, 'generation_start')
        reportOperationalError(error, {
          eventName: 'generation_failed',
          appErrorContext: 'generation_start',
          projectId,
          feature: 'generation',
          checkPoint: 'generation_start',
          traceId,
          opsProperties: {
            source: 'shooting_guide_bootstrap',
            phase: 'start',
            error_kind: appError.kind,
            briefVersionId,
          },
        })
        setGenerationStartError({
          key: generationStartKey,
          error: appError,
        })
      })
      .finally(() => {
        if (startingGenerationKeyRef.current === generationStartKey) {
          startingGenerationKeyRef.current = null
        }
      })
  }, [
    activeGenerationRequestId,
    briefVersionId,
    projectId,
    queryClient,
    router,
  ])

  return {
    activeGenerationRequestId,
    storedGenerationRequestId,
    activeGenerationStartError,
  }
}
