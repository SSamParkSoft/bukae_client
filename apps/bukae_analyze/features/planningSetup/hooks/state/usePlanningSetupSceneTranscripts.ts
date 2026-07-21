'use client'

import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getSceneTranscripts } from '@/lib/services/sceneTranscripts'
import {
  getStoredSceneTranscripts,
  storeSceneTranscripts,
} from '@/lib/storage/sceneTranscriptsStorage'
import type { SceneTranscriptsResult, ScriptTracks } from '@/lib/types/domain'

export interface PlanningSetupSceneTranscriptsState {
  sceneTranscripts: SceneTranscriptsResult | null
  scriptTracks: ScriptTracks | null
  isLoading: boolean
  isError: boolean
  refetch: () => void
}

export function usePlanningSetupSceneTranscripts(
  projectId: string
): PlanningSetupSceneTranscriptsState {
  const cached = useMemo(() => getStoredSceneTranscripts(projectId), [projectId])
  const query = useQuery({
    queryKey: ['planningSetupSceneTranscripts', projectId],
    queryFn: async () => {
      const result = await getSceneTranscripts(projectId)
      storeSceneTranscripts(projectId, result)
      return result
    },
    enabled: Boolean(projectId) && !cached,
    initialData: cached ?? undefined,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })

  return {
    sceneTranscripts: query.data ?? null,
    scriptTracks: query.data?.scriptTracks ?? null,
    isLoading: query.isLoading && !cached,
    isError: query.isError,
    refetch: () => {
      void query.refetch()
    },
  }
}
