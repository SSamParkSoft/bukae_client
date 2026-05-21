import type { SceneTranscriptsViewModel } from '@/features/videoAnalysis/types/viewModel'
import { SceneTranscriptCard } from './SceneTranscriptCard'
import { SceneTranscriptUnavailableView } from './SceneTranscriptStates'

interface Props {
  data: SceneTranscriptsViewModel
}

export function SceneTranscriptTab({ data }: Props) {
  if (!data.available) {
    return <SceneTranscriptUnavailableView reason={data.unavailableReason} />
  }

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-4 px-6 py-4 border-b border-white/10">
        <span className="font-14-rg text-white/50">{data.sceneCountLabel}</span>
        <span className="font-14-rg text-white/50">{data.totalDurationLabel}</span>
        {data.language && (
          <span className="ml-auto font-12-md text-white/40 uppercase">{data.language}</span>
        )}
      </div>

      <div className="flex flex-col">
        {data.scenes.map((scene) => (
          <SceneTranscriptCard key={scene.sceneNumber} scene={scene} />
        ))}
      </div>
    </div>
  )
}

export {
  SceneTranscriptTabError,
  SceneTranscriptTabLoading,
} from './SceneTranscriptStates'
