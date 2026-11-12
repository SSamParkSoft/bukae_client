'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { FileWarning } from 'lucide-react'
import { PlanAccessErrorGate } from '@/components/errors/PlanAccessErrorGate'
import { PageErrorState } from '@/components/errors/PageErrorState'
import { PageState } from '@/components/layout/PageState'
import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { useGenerationPolling } from '@/features/shootingGuide/hooks/state/useGenerationPolling'
import { getGenerationFailureDetail } from '@/features/shootingGuide/lib/generationState'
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

  const { generation, error, generationFailureMessage, isStalled, retry } = useGenerationPolling(
    projectId,
    activeGenerationRequestId,
    initialGeneration,
    initialError
  )
  const {
    pageError,
    viewModel,
    isLoading,
    loadingLabel,
  } = resolveShootingGuidePageState({
    projectId,
    activeGenerationRequestId,
    generation,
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
    { label: '목록으로', href: '/projects', variant: 'secondary' as const },
    ...(feedbackUrl
      ? [{ label: '버그 신고하기', href: feedbackUrl, external: true }]
      : []),
  ]
  const canRetryRead = pageError?.kind === 'network_error' || pageError?.kind === 'server_error' || pageError?.status === 408 || pageError?.status === 429
  if (pageError && !viewModel) {
    return (
      <PlanAccessErrorGate error={pageError}>
        <PageState>
          <PageErrorState
            title={pageError.title}
            description={pageError.message}
            icon={FileWarning}
            actions={[
              ...(canRetryRead ? [{ label: '다시 시도', onClick: retry }] : []),
              { label: '목록으로', href: '/projects', variant: 'secondary' as const },
            ]}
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

  if (isStalled && !viewModel) {
    return <PageState><PageErrorState title="작업 상태 조회가 멈췄어요" description="작업 완료 여부를 아직 확인하지 못했어요. 기존 작업의 상태를 다시 확인해 주세요." actions={[{ label: '다시 시도', onClick: retry }, { label: '목록으로', href: '/projects', variant: 'secondary' }]} /></PageState>
  }

  return (
    <div className="relative min-h-[640px]">
      {pageError ? <p role="alert" className="mb-4 text-sm text-white/70">최신 상태를 확인하지 못했어요. {canRetryRead ? <button type="button" onClick={retry} className="text-highlight underline">다시 시도</button> : null}</p> : null}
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
