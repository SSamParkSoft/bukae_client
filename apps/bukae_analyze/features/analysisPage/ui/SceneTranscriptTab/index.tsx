import type { ScriptTracks } from '@/lib/types/domain'
import { ScriptTrackTab } from '../ScriptTrackTab'

interface Props {
  data: ScriptTracks | null
}

export function SceneTranscriptTab({ data }: Props) {
  return <ScriptTrackTab data={data} />
}

export {
  ScriptTrackTabError as SceneTranscriptTabError,
  ScriptTrackTabLoading as SceneTranscriptTabLoading,
  ScriptTrackUnavailableView as SceneTranscriptUnavailableView,
} from '../ScriptTrackStates'
