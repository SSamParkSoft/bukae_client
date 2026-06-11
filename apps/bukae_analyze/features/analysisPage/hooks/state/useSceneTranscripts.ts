'use client'

import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getSceneTranscripts } from '@/lib/services/sceneTranscripts'
import {
  getStoredSceneTranscripts,
  storeSceneTranscripts,
} from '@/lib/storage/sceneTranscriptsStorage'
import type { SceneTranscriptsResult } from '@/lib/types/domain'
import type { SceneTranscriptsViewModel, SceneTranscriptItemViewModel } from '@/features/videoAnalysis/types/viewModel'

function formatDurationSec(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = Math.round(sec % 60)
  if (m > 0) return `${m}분 ${s}초`
  return `${s}초`
}

function mapToViewModel(data: SceneTranscriptsResult): SceneTranscriptsViewModel {
  const scenes: SceneTranscriptItemViewModel[] = data.scenes.map((scene) => ({
    sceneNumber: scene.sceneNumber,
    sceneRole: scene.sceneRole,
    timeRangeLabel: scene.timeRange ?? (
      scene.startTimeSec != null && scene.endTimeSec != null
        ? `${scene.startTimeSec.toFixed(1)}s – ${scene.endTimeSec.toFixed(1)}s`
        : ''
    ),
    durationLabel: scene.durationSec != null ? formatDurationSec(scene.durationSec) : undefined,
    onScreenText: scene.onScreenText,
    displayScript: scene.displayScript || undefined,
    spokenTranscript: scene.spokenTranscript || undefined,
    spokenTranscriptInference: scene.spokenTranscriptInference,
    spokenTranscriptInferenceReason: scene.spokenTranscriptInferenceReason || undefined,
    spokenTranscriptInaccurate: scene.spokenTranscriptInaccurate,
    spokenTranscriptInaccurateReason: scene.spokenTranscriptInaccurateReason || undefined,
    speechRecognitionTranscript: scene.speechRecognitionTranscript || undefined,
    overlayText: scene.overlayText,
    visualSummary: scene.visualSummary || undefined,
    confidence: scene.confidence,
    notes: scene.notes || undefined,
  }))

  return {
    available: data.available,
    unavailableReason: data.unavailableReason,
    sceneCountLabel: `${data.sceneCount}개 씬`,
    totalDurationLabel: formatDurationSec(data.totalDurationSec),
    language: data.language,
    scenes,
  }
}

export interface SceneTranscriptsState {
  viewModel: SceneTranscriptsViewModel | null
  isLoading: boolean
  isError: boolean
}

export function useSceneTranscripts(
  projectId: string,
  enabled: boolean
): SceneTranscriptsState {
  const cached = useMemo(() => getStoredSceneTranscripts(projectId), [projectId])

  const query = useQuery({
    queryKey: ['sceneTranscripts', projectId],
    queryFn: async () => {
      const result = await getSceneTranscripts(projectId)
      storeSceneTranscripts(projectId, result)
      return result
    },
    enabled: enabled && !cached,
    initialData: cached ?? undefined,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })

  const viewModel = useMemo(
    () => (query.data ? mapToViewModel(query.data) : null),
    [query.data]
  )

  return {
    viewModel,
    isLoading: query.isLoading && !cached,
    isError: query.isError,
  }
}
