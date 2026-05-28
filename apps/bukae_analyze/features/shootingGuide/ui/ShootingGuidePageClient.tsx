'use client'

import { useMemo } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { FileText, FileWarning } from 'lucide-react'
import { PageErrorState } from '@/components/errors/PageErrorState'
import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { useGenerationPolling } from '@/features/shootingGuide/hooks/state/useGenerationPolling'
import { useGenerationOperationalTracking } from '@/features/shootingGuide/hooks/state/useGenerationOperationalTracking'
import { useShootingGuideGenerationBootstrap } from '@/features/shootingGuide/hooks/state/useShootingGuideGenerationBootstrap'
import { getGenerationFailureDetail } from '@/features/shootingGuide/lib/generationState'
import { getShootingGuideErrorActions } from '@/features/shootingGuide/lib/shootingGuideErrorActions'
import { resolveShootingGuidePageState } from '@/features/shootingGuide/lib/shootingGuidePageState'
import { buildFeedbackUrl } from '@/lib/utils/feedbackUrl'
import { SceneCard } from './SceneCard'
import type { Generation } from '@/lib/types/domain'
import type { ResolvedAppError } from '@/lib/errors/appError'
import { FeedbackPrompt, type FeedbackPromptContent } from '@/components/feedback/FeedbackPrompt'

export function ShootingGuidePageClient({
  projectId,
  briefVersionId,
  generationRequestId,
  initialGeneration,
  initialError,
  feedbackPrompt,
}: {
  projectId: string | null
  briefVersionId: string | null
  generationRequestId: string | null
  initialGeneration: Generation | null
  initialError: ResolvedAppError | null
  feedbackPrompt: FeedbackPromptContent
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const queryString = searchParams.toString()
  const {
    activeGenerationRequestId,
    storedGenerationRequestId,
    activeGenerationStartError,
  } = useShootingGuideGenerationBootstrap({
    projectId,
    briefVersionId,
    generationRequestId,
    initialGeneration,
  })

  const { generation, error, generationFailureMessage } = useGenerationPolling(
    projectId,
    activeGenerationRequestId,
    initialGeneration,
    initialError
  )
  const activeGenerationPollingTimeoutError = useGenerationOperationalTracking({
    projectId,
    activeGenerationRequestId,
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
    briefVersionId,
    storedGenerationRequestId,
    generation,
    startError: activeGenerationStartError,
    timeoutError: activeGenerationPollingTimeoutError,
    pollingError: error,
  })
  const generationFailureDetail = getGenerationFailureDetail(generation)
  const feedbackUrl = useMemo(
    () =>
      buildFeedbackUrl(
        {
          formUrl: process.env.NEXT_PUBLIC_FEEDBACK_FORM_URL,
          currentPageEntryId: process.env.NEXT_PUBLIC_FEEDBACK_FORM_CURRENT_PAGE_ENTRY_ID,
          projectIdEntryId: process.env.NEXT_PUBLIC_FEEDBACK_FORM_PROJECT_ID_ENTRY_ID,
          userNameEntryId: process.env.NEXT_PUBLIC_FEEDBACK_FORM_USER_NAME_ENTRY_ID,
          userEmailEntryId: process.env.NEXT_PUBLIC_FEEDBACK_FORM_USER_EMAIL_ENTRY_ID,
        },
        {
          pathname,
          search: queryString,
          projectId,
        }
      ),
    [pathname, projectId, queryString]
  )
  const generationFailureActions = [
    { label: '처음으로', href: '/', variant: 'secondary' as const },
    ...(feedbackUrl
      ? [{ label: '버그 신고하기', href: feedbackUrl, external: true }]
      : []),
  ]
  const documentHref = projectId && activeGenerationRequestId
    ? `/shooting-guide/document?${new URLSearchParams({
      projectId,
      generationRequestId: activeGenerationRequestId,
    }).toString()}`
    : null

  if (pageError) {
    return (
      <PageErrorState
        title={pageError.title}
        description={pageError.message}
        icon={FileWarning}
        className="min-h-[520px]"
        actions={getShootingGuideErrorActions(pageError, () => router.refresh())}
      />
    )
  }

  if (generationFailureMessage) {
    return (
      <PageErrorState
        title={generationFailureMessage}
        detail={generationFailureDetail}
        icon={FileWarning}
        className="min-h-[520px]"
        actions={generationFailureActions}
      />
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
          {documentHref ? (
            <div className="mb-6 flex justify-end">
              <a
                href={documentHref}
                className="inline-flex items-center gap-2 rounded-lg bg-white/12 px-4 py-2 font-14-md text-white transition-colors hover:bg-white/18"
              >
                <FileText className="size-4" strokeWidth={1.8} aria-hidden />
                문서로 보기
              </a>
            </div>
          ) : null}
          {viewModel.scenes.map((scene) => (
            <SceneCard key={scene.sceneLabel} scene={scene} />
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
