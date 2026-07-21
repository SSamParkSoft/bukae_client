'use client'

import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getSceneTranscripts } from '@/lib/services/sceneTranscripts'
import {
  getStoredSceneTranscripts,
  storeSceneTranscripts,
} from '@/lib/storage/sceneTranscriptsStorage'
import type { ScriptTracks } from '@/lib/types/domain'

export interface SceneTranscriptsState {
  scriptTracks: ScriptTracks | null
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

  const scriptTracks = useMemo(
    () => query.data?.scriptTracks ?? null,
    [query.data]
  )

  return {
    scriptTracks,
    isLoading: query.isLoading && !cached,
    isError: query.isError,
  }
}
