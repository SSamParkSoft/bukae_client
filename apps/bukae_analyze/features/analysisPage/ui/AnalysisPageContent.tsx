'use client'

import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { useAnalysisPageContext } from '@/features/analysisPage/context/AnalysisPageContext'
import { useSceneTranscripts } from '@/features/analysisPage/hooks/state/useSceneTranscripts'
import { AnalysisErrorView } from './AnalysisErrorView'
import { AnalysisInsightPanel } from './AnalysisInsightPanel'
import { AnalysisVideoPanel } from './AnalysisVideoPanel'
import { HookAnalysisTab } from './HookAnalysisTab'
import { PageTabs } from './PageTabs'
import {
  SceneTranscriptTab,
  SceneTranscriptTabError,
  SceneTranscriptTabLoading,
} from './SceneTranscriptTab'
import { ThumbnailAnalysisTab } from './ThumbnailAnalysisTab'
import {
  VideoStructureDetailSections,
  VideoStructureTab,
} from './VideoStructureTab'
import { BenchmarkResultActionPanel } from './BenchmarkResultActionPanel'

export function AnalysisPageContent() {
  const {
    activeTab,
    setActiveTab,
    tabs,
    viewModel,
    videoSrc,
    isReady,
    isLoading,
    isFailed,
    analysisProgress,
    errorType,
    errorMessage,
    appError,
    projectId,
    benchmarkAnalysisId,
  } = useAnalysisPageContext()

  const transcripts = useSceneTranscripts(projectId, activeTab === 'transcript' && isReady)

  if (isFailed) {
    return (
      <div className="flex min-w-0 flex-1 flex-col pt-10 pb-32">
        <AnalysisErrorView
          errorType={errorType}
          errorMessage={errorMessage}
          appError={appError}
        />
      </div>
    )
  }

  if (!isReady || isLoading || !viewModel) {
    return (
      <div className="relative flex min-w-0 flex-1 flex-col">
        <AnalysisLoadingOverlay
          visible
          percent={analysisProgress?.percent}
          stageLabel={analysisProgress?.stageLabel}
        />
      </div>
    )
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col pt-10 pb-32">
      <div className="flex min-w-0 gap-x-[38.25px]">
        <AnalysisVideoPanel
          posterUrl={viewModel.thumbnail.imageUrl}
          videoSrc={videoSrc}
        />

        <div className="flex h-[572px] min-w-0 max-w-[1000px] flex-1 flex-col">
          <PageTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />
          <div className="min-w-0 flex-1 overflow-y-auto scrollbar-hide">
            {activeTab === 'thumbnail' && <ThumbnailAnalysisTab data={viewModel.thumbnail} />}
            {activeTab === 'hook' && <HookAnalysisTab data={viewModel.hook} />}
            {activeTab === 'structure' && <VideoStructureTab data={viewModel.structure} />}
            {activeTab === 'transcript' && (
              transcripts.isLoading ? <SceneTranscriptTabLoading /> :
              transcripts.isError ? <SceneTranscriptTabError /> :
              transcripts.viewModel ? <SceneTranscriptTab data={transcripts.viewModel} /> :
              null
            )}
          </div>
        </div>
        {benchmarkAnalysisId ? (
          <BenchmarkResultActionPanel
            projectId={projectId}
            benchmarkAnalysisId={benchmarkAnalysisId}
          />
        ) : null}
      </div>

      {activeTab === 'thumbnail' && (
        <AnalysisInsightPanel evidence={viewModel.thumbnail.evidence} />
      )}
      {activeTab === 'hook' && (
        <AnalysisInsightPanel evidence={viewModel.hook.evidence} />
      )}
      {activeTab === 'structure' && (
        <VideoStructureDetailSections data={viewModel.structure} />
      )}
    </div>
  )
}
