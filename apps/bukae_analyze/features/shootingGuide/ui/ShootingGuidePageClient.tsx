'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { FileWarning } from 'lucide-react'
import { PageErrorState } from '@/components/errors/PageErrorState'
import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { useGenerationPolling } from '@/features/shootingGuide/hooks/state/useGenerationPolling'
import { useGenerationOperationalTracking } from '@/features/shootingGuide/hooks/state/useGenerationOperationalTracking'
import { useShootingGuideGenerationBootstrap } from '@/features/shootingGuide/hooks/state/useShootingGuideGenerationBootstrap'
import { getGenerationFailureDetail } from '@/features/shootingGuide/lib/generationState'
import { getShootingGuideErrorActions } from '@/features/shootingGuide/lib/shootingGuideErrorActions'
import { resolveShootingGuidePageState } from '@/features/shootingGuide/lib/shootingGuidePageState'
import { useFeedbackUrl } from '@/lib/hooks/useFeedbackUrl'
import { SceneCard } from './SceneCard'
import type { Generation } from '@/lib/types/domain'
import type { ResolvedAppError } from '@/lib/errors/appError'
import { FeedbackPrompt, type FeedbackPromptContent } from '@/components/feedback/FeedbackPrompt'
import type { ShootingGuideViewModel } from '@/features/shootingGuide/types/viewModel'
import {
  buildReferenceTemplateGenerationPayload,
  getStoredReferenceTemplateDraft,
} from '@/lib/storage/referenceTemplateStorage'
import { useShootingGuideDocumentStore } from '@/store/useShootingGuideDocumentStore'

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
  const setDocumentViewModel = useShootingGuideDocumentStore((state) => state.setViewModel)
  const resetDocumentViewModel = useShootingGuideDocumentStore((state) => state.reset)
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
  const finalScriptScenesById = useMemo(() => {
    if (!projectId) return {}
    const payload = buildReferenceTemplateGenerationPayload(getStoredReferenceTemplateDraft(projectId))

    return Object.fromEntries(
      (payload?.finalScriptScenes ?? []).map((scene) => [scene.sceneId, scene.script])
    )
  }, [activeGenerationRequestId, projectId])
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
    finalScriptScenesById,
    startError: activeGenerationStartError,
    timeoutError: activeGenerationPollingTimeoutError,
    pollingError: error,
  })
  const [scriptOverrides, setScriptOverrides] = useState<Record<string, string>>({})
  const generationFailureDetail = getGenerationFailureDetail(generation)
  const editableViewModel = useMemo<ShootingGuideViewModel | null>(() => {
    if (!viewModel) return null

    return {
      scenes: viewModel.scenes.map((scene) => {
        const override = scriptOverrides[scene.sceneKey]
        if (!override) return scene

        return {
          ...scene,
          audioScriptItems: [{ label: '스크립트', lines: [override] }],
        }
      }),
    }
  }, [scriptOverrides, viewModel])
  useEffect(() => {
    setScriptOverrides({})
  }, [activeGenerationRequestId])
  useEffect(() => {
    setDocumentViewModel(editableViewModel)
    return () => resetDocumentViewModel()
  }, [editableViewModel, resetDocumentViewModel, setDocumentViewModel])
  const feedbackUrl = useFeedbackUrl({ projectId })
  const generationFailureActions = [
    { label: '처음으로', href: '/', variant: 'secondary' as const },
    ...(feedbackUrl
      ? [{ label: '버그 신고하기', href: feedbackUrl, external: true }]
      : []),
  ]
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
          {editableViewModel?.scenes.map((scene) => (
            <SceneCard
              key={scene.sceneKey}
              scene={scene}
              onScriptChange={(sceneKey, script) => {
                setScriptOverrides((prev) => ({
                  ...prev,
                  [sceneKey]: script,
                }))
              }}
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
