'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { FileWarning } from 'lucide-react'
import { PlanAccessErrorGate } from '@/components/errors/PlanAccessErrorGate'
import { PageErrorState } from '@/components/errors/PageErrorState'
import { PageState } from '@/components/layout/PageState'
import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { useGenerationPolling } from '@/features/shootingGuide/hooks/state/useGenerationPolling'
import { useGenerationOperationalTracking } from '@/features/shootingGuide/hooks/state/useGenerationOperationalTracking'
import { getGenerationFailureDetail } from '@/features/shootingGuide/lib/generationState'
import { getShootingGuideErrorActions } from '@/features/shootingGuide/lib/shootingGuideErrorActions'
import { resolveShootingGuidePageState } from '@/features/shootingGuide/lib/shootingGuidePageState'
import { useFeedbackUrl } from '@/lib/hooks/useFeedbackUrl'
import { SceneCard } from './SceneCard'
import type { Generation } from '@/lib/types/domain'
import type { ResolvedAppError } from '@/lib/errors/appError'
import { FeedbackPrompt, type FeedbackPromptContent } from '@/components/feedback/FeedbackPrompt'
import { useShootingGuideDocumentStore } from '@/store/useShootingGuideDocumentStore'

export function ShootingGuidePageClient({
  projectId,
  generationRequestId,
  initialGeneration,
  initialError,
  feedbackPrompt,
}: {
  projectId: string | null
  generationRequestId: string | null
  initialGeneration: Generation | null
  initialError: ResolvedAppError | null
  feedbackPrompt: FeedbackPromptContent
}) {
  const router = useRouter()
  const setDocumentViewModel = useShootingGuideDocumentStore((state) => state.setViewModel)
  const resetDocumentViewModel = useShootingGuideDocumentStore((state) => state.reset)
  const activeGenerationRequestId = generationRequestId

  const { generation, error, generationFailureMessage } = useGenerationPolling(
    projectId,
    activeGenerationRequestId,
    initialGeneration,
    initialError
  )
  const activeGenerationPollingTimeoutError = useGenerationOperationalTracking({
    projectId,
    activeGenerationRequestId,
    isHistoryReviewMode: true,
    generation,
    generationFailureMessage,
    error,
    initialError,
  })
  const {
    pageError,
    viewModel,
    isLoading,
    loadingLabel,
  } = resolveShootingGuidePageState({
    projectId,
    activeGenerationRequestId,
    storedGenerationRequestId: null,
    briefVersionId: null,
    generation,
    startError: null,
    timeoutError: activeGenerationPollingTimeoutError,
    pollingError: error,
  })
  const generationFailureDetail = getGenerationFailureDetail(generation)
  useEffect(() => {
    if (pageError?.kind !== 'project_expired') return
    router.replace('/projects?notice=project-expired')
  }, [pageError, router])
  useEffect(() => {
    setDocumentViewModel(viewModel)
    return () => resetDocumentViewModel()
  }, [viewModel, resetDocumentViewModel, setDocumentViewModel])
  const feedbackUrl = useFeedbackUrl({ projectId })
  const generationFailureActions = [
    { label: '처음으로', href: '/', variant: 'secondary' as const },
    ...(feedbackUrl
      ? [{ label: '버그 신고하기', href: feedbackUrl, external: true }]
      : []),
  ]
  if (pageError) {
    return (
      <PlanAccessErrorGate error={pageError}>
        <PageState>
          <PageErrorState
            title={pageError.title}
            description={pageError.message}
            icon={FileWarning}
            actions={getShootingGuideErrorActions(pageError, () => router.refresh())}
          />
        </PageState>
      </PlanAccessErrorGate>
    )
  }

  if (generationFailureMessage) {
    return (
      <PageState>
        <PageErrorState
          title={generationFailureMessage}
          detail={generationFailureDetail}
          icon={FileWarning}
          actions={generationFailureActions}
        />
      </PageState>
    )
  }

  return (
    <div className="relative min-h-[640px]">
      {viewModel ? (
        <>
          {projectId ? (
            <FeedbackPrompt
              projectId={projectId}
              content={feedbackPrompt}
              className="mb-6"
            />
          ) : null}
          {viewModel.scenes.map((scene) => (
            <SceneCard
              key={scene.sceneKey}
              scene={scene}
              readOnly

            />
          ))}
        </>
      ) : null}

      <AnalysisLoadingOverlay
        visible={isLoading}
        label={loadingLabel}
      />
    </div>
  )
}
