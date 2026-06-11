'use client'

import { useEffect } from 'react'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import type { PlanningSetupAnswers } from '@/lib/types/domain'
import { usePlanningSetupForm } from '@/features/planningSetup/hooks/form/usePlanningSetupForm'
import { createPlanningSetupViewModel } from '@/features/planningSetup/lib/createPlanningSetupViewModel'
import { usePlanningStore } from '@/store/usePlanningStore'
import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { CategoryQuestion } from './CategoryQuestion'
import { CreationModeSelection } from './CreationModeSelection'
import { CoreMaterialQuestion } from './CoreMaterialQuestion'
import { FaceExposureQuestion } from './FaceExposureQuestion'
import { ReferenceUsageQuestion } from './ReferenceUsageQuestion'
import { ShootingQuestion } from './ShootingQuestion'
import { VideoLengthQuestion } from './VideoLengthQuestion'
import { useReferenceTemplatePreparation } from '../hooks/state/useReferenceTemplatePreparation'
import { usePlanningSetupSceneTranscripts } from '../hooks/state/usePlanningSetupSceneTranscripts'

export function PlanningSetupPageClient({
  projectId,
  legacyInitialAnswers,
}: {
  projectId: string
  legacyInitialAnswers: PlanningSetupAnswers
}) {
  const form = usePlanningSetupForm(projectId, legacyInitialAnswers)
  const viewModel = createPlanningSetupViewModel(form)
  const submitError = usePlanningStore((state) => state.submitError)
  const referenceTemplate = useReferenceTemplatePreparation(projectId)
  const selectedCreationMode = referenceTemplate.draft?.selectedCreationMode ?? null
  const selectedSourceChoice = referenceTemplate.draft?.scriptSourceChoice ?? null
  const sceneTranscriptState = usePlanningSetupSceneTranscripts(projectId)

  useEffect(() => {
    trackVercelEvent('planning_setup_page_viewed', {
      projectId,
      flow: 'planning_setup',
      step: 'planning_setup_submit',
    })
  }, [projectId])

  return (
    <div className="relative pb-32">
      {submitError ? (
        <div
          role="alert"
          aria-live="polite"
          className="mx-6 mb-6 rounded-lg border border-highlight/30 bg-white/8 px-5 py-4 font-16-rg text-highlight"
        >
          {submitError}
        </div>
      ) : null}

      <CreationModeSelection
        selectedSourceChoice={selectedSourceChoice}
        sceneTranscripts={sceneTranscriptState.sceneTranscripts}
        isSceneTranscriptsLoading={sceneTranscriptState.isLoading}
        isSceneTranscriptsError={sceneTranscriptState.isError}
        onRetrySceneTranscripts={sceneTranscriptState.refetch}
        onSelectScriptSource={(choice) => {
          if (
            choice === 'narration' &&
            sceneTranscriptState.sceneTranscripts?.transcriptMode === 'subtitle_dominant'
          ) {
            return
          }
          referenceTemplate.selectScriptSourceChoice(choice)
        }}
      />

      {selectedCreationMode === 'reference_mood' ? (
        <div className="flex">
          <div className="flex flex-1 min-w-0 flex-col gap-10 px-6">
            <CoreMaterialQuestion data={viewModel.coreMaterial} />
            <div className="h-px bg-white/20" />
            <ReferenceUsageQuestion data={viewModel.referenceUsage} />
            <div className="h-px bg-white/20" />
            <VideoLengthQuestion data={viewModel.videoLength} />
          </div>

          <div className="flex flex-1 min-w-0 flex-col gap-10 px-6">
            <CategoryQuestion data={viewModel.category} />
            <div className="h-px bg-white/20" />
            <FaceExposureQuestion data={viewModel.faceExposure} />
            <div className="h-px bg-white/20" />
            <ShootingQuestion data={viewModel.shooting} />
          </div>
        </div>
      ) : null}

      <AnalysisLoadingOverlay
        visible={referenceTemplate.isPreparing}
        label="레퍼런스 템플릿을 준비하고 있어요"
        stageLabel="자막 흐름과 씬 구성을 템플릿으로 정리하는 중입니다."
      />
    </div>
  )
}
