'use client'

import { useMemo, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Download, FileWarning } from 'lucide-react'
import { PageErrorState } from '@/components/errors/PageErrorState'
import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { useGenerationPolling } from '@/features/shootingGuide/hooks/state/useGenerationPolling'
import { useGenerationOperationalTracking } from '@/features/shootingGuide/hooks/state/useGenerationOperationalTracking'
import { useShootingGuideGenerationBootstrap } from '@/features/shootingGuide/hooks/state/useShootingGuideGenerationBootstrap'
import { getGenerationFailureDetail } from '@/features/shootingGuide/lib/generationState'
import { getShootingGuideErrorActions } from '@/features/shootingGuide/lib/shootingGuideErrorActions'
import { resolveShootingGuidePageState } from '@/features/shootingGuide/lib/shootingGuidePageState'
import { buildShootingGuidePrintHtml } from '@/features/shootingGuide/lib/shootingGuidePrintDocument'
import { buildFeedbackUrl } from '@/lib/utils/feedbackUrl'
import { getGenerationArtifactContent } from '@/lib/services/generationArtifacts'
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
  const [isDownloadingDocument, setIsDownloadingDocument] = useState(false)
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
  const canDownloadDocument = Boolean(projectId && activeGenerationRequestId)

  const handleDownloadDocument = async () => {
    if (!projectId || !activeGenerationRequestId || typeof window === 'undefined') {
      return
    }

    setIsDownloadingDocument(true)
    try {
      const artifact = await getGenerationArtifactContent(projectId, activeGenerationRequestId, 'SCRIPT_MD')
      const printWindow = window.open('', '_blank')
      if (!printWindow) {
        window.alert('팝업이 차단되어 PDF 문서를 열 수 없습니다.')
        return
      }
      printWindow.document.open()
      printWindow.document.write(buildShootingGuidePrintHtml(artifact.text))
      printWindow.document.close()
      printWindow.focus()
    } catch {
      window.alert('PDF 문서를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.')
    } finally {
      setIsDownloadingDocument(false)
    }
  }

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
          {canDownloadDocument ? (
            <div className="mb-6 flex justify-end">
              <button
                type="button"
                onClick={handleDownloadDocument}
                disabled={isDownloadingDocument}
                className="inline-flex items-center gap-2 rounded-lg bg-white/12 px-4 py-2 font-14-md text-white transition-colors hover:bg-white/18 disabled:cursor-not-allowed disabled:opacity-55"
              >
                <Download className="size-4" strokeWidth={1.8} aria-hidden />
                {isDownloadingDocument ? '문서 준비 중' : 'PDF 다운로드'}
              </button>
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
