'use client'

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { FileWarning } from 'lucide-react'
import { InsufficientCreditErrorGate } from '@/components/errors/InsufficientCreditErrorGate'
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
  subscribeReferenceTemplateDraftChanges,
} from '@/lib/storage/referenceTemplateStorage'
import { useShootingGuideDocumentStore } from '@/store/useShootingGuideDocumentStore'

export function ShootingGuidePageClient({
  projectId,
  briefVersionId,
  generationRequestId,
  isHistoryReviewMode,
  isDirectGenerationMode,
  isReferenceGuideMode,
  initialGeneration,
  initialError,
  feedbackPrompt,
}: {
  projectId: string | null
  briefVersionId: string | null
  generationRequestId: string | null
  isHistoryReviewMode: boolean
  isDirectGenerationMode: boolean
  isReferenceGuideMode?: boolean
  initialGeneration: Generation | null
  initialError: ResolvedAppError | null
  feedbackPrompt: FeedbackPromptContent
}) {
  const router = useRouter()
  const isReferenceDirectMode = isDirectGenerationMode || isReferenceGuideMode === true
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
    isDirectGenerationMode: isReferenceDirectMode,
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
    isHistoryReviewMode,
    generation,
    generationFailureMessage,
    error,
    initialError,
  })
  const referenceTemplateDraft = useSyncExternalStore(
    subscribeReferenceTemplateDraftChanges,
    () => !isReferenceDirectMode && projectId ? getStoredReferenceTemplateDraft(projectId) : null,
    () => null
  )
  const referenceTemplateOverrides = useMemo(() => {
    const payload = buildReferenceTemplateGenerationPayload(referenceTemplateDraft)
    const finalScriptScenesById: Record<string, string> = Object.fromEntries(
      (payload?.finalScriptScenes ?? []).map((scene) => [scene.sceneId, scene.script])
    )
    const finalOverlayScenesById: Record<string, string[]> = {}

    ;(payload?.adaptedScenes ?? []).forEach((scene) => {
      const sceneId = `reference_scene_${scene.sceneNumber}`
      finalScriptScenesById[sceneId] = scene.finalScript
      finalOverlayScenesById[sceneId] = scene.overlayText
    })

    return { finalScriptScenesById, finalOverlayScenesById }
  }, [referenceTemplateDraft])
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
    finalScriptScenesById: referenceTemplateOverrides.finalScriptScenesById,
    finalOverlayScenesById: referenceTemplateOverrides.finalOverlayScenesById,
    startError: activeGenerationStartError,
    timeoutError: activeGenerationPollingTimeoutError,
    pollingError: error,
  })
  const [scriptOverrides, setScriptOverrides] = useState<Record<string, string>>({})
  const [fixedOverlayOverrides, setFixedOverlayOverrides] = useState<Record<string, string[]>>({})
  const generationFailureDetail = getGenerationFailureDetail(generation)
  useEffect(() => {
    if (pageError?.kind !== 'project_expired') return
    router.replace('/projects?notice=project-expired')
  }, [pageError, router])
  const editableViewModel = useMemo<ShootingGuideViewModel | null>(() => {
    if (!viewModel) return null

    return {
      scenes: viewModel.scenes.map((scene) => {
        const scriptOverride = scriptOverrides[scene.sceneKey]
        const fixedOverlayOverride = fixedOverlayOverrides[scene.sceneKey]
        if (!scriptOverride && fixedOverlayOverride === undefined) return scene

        return {
          ...scene,
          audioScriptItems: scriptOverride
            ? [{ label: '스크립트', lines: [scriptOverride] }]
            : scene.audioScriptItems,
          fixedOverlayItems: fixedOverlayOverride !== undefined
            ? (fixedOverlayOverride.length > 0 ? [{ label: '고정자막', lines: fixedOverlayOverride }] : [])
            : scene.fixedOverlayItems,
        }
      }),
    }
  }, [fixedOverlayOverrides, scriptOverrides, viewModel])
  useEffect(() => {
    setScriptOverrides({})
    setFixedOverlayOverrides({})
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
      <InsufficientCreditErrorGate error={pageError}>
        <PageErrorState
          title={pageError.title}
          description={pageError.message}
          icon={FileWarning}
          className="min-h-[520px]"
          actions={getShootingGuideErrorActions(pageError, () => router.refresh())}
        />
      </InsufficientCreditErrorGate>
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
              onScriptChange={isDirectGenerationMode ? undefined : (sceneKey, script, fixedOverlayLines) => {
                setScriptOverrides((prev) => ({
                  ...prev,
                  [sceneKey]: script,
                }))
                setFixedOverlayOverrides((prev) => ({
                  ...prev,
                  [sceneKey]: fixedOverlayLines,
                }))
              }}
              readOnly={isDirectGenerationMode}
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
