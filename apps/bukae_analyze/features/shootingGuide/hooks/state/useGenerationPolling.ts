'use client'

import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { resolveAppError, type ResolvedAppError } from '@/lib/errors/appError'
import { getGeneration } from '@/lib/services/generations'
import { getGenerationFailureMessage, isGenerationCompleted } from '@/features/shootingGuide/lib/generationState'
import type { Generation } from '@/lib/types/domain'
import { POLLING_MAX_DURATION_MS } from '@/lib/utils/pollingThresholds'

const GENERATION_POLLING_INTERVAL_MS = 5000

export interface GenerationPollingState {
  generation: Generation | null
  error: ResolvedAppError | null
  generationFailureMessage: string | null
  isStalled: boolean
  retry: () => void
}

export function useGenerationPolling(
  projectId: string | null,
  generationRequestId: string | null,
  initialGeneration: Generation | null,
  initialError: ResolvedAppError | null
): GenerationPollingState {
  const [stalledRequestId, setStalledRequestId] = useState<string | null>(null)
  const pollingStartedAtRef = useRef<number | null>(null)

  useEffect(() => {
    pollingStartedAtRef.current = Date.now()
    const timer = setTimeout(() => setStalledRequestId(generationRequestId), POLLING_MAX_DURATION_MS)
    return () => clearTimeout(timer)
  }, [generationRequestId])

  const query = useQuery({
    queryKey: ['generation', projectId, generationRequestId],
    queryFn: () => getGeneration(projectId as string, generationRequestId as string),
    enabled: Boolean(projectId && generationRequestId),
    initialData: initialGeneration ?? undefined,
    refetchOnWindowFocus: false,
    refetchInterval: (queryState) => {
      const generation = queryState.state.data

      if (isGenerationCompleted(generation ?? null)) return false
      if (getGenerationFailureMessage(generation ?? null)) return false
      if (
        pollingStartedAtRef.current &&
        Date.now() - pollingStartedAtRef.current >= POLLING_MAX_DURATION_MS
      ) {
        return false
      }

      return GENERATION_POLLING_INTERVAL_MS
    },
  })

  const generation = query.data ?? null
  const generationFailureMessage = getGenerationFailureMessage(generation)
  const queryError = query.error
    ? resolveAppError(query.error, 'generation_polling')
    : null
  const error = generationFailureMessage
    ? null
    : queryError ?? (!generation ? initialError : null)

  return {
    generation, error, generationFailureMessage,
    isStalled: Boolean(generationRequestId && stalledRequestId === generationRequestId) && !isGenerationCompleted(generation) && !generationFailureMessage,
    // This only reads the existing request; legacy generation is never restarted.
    retry: () => { void query.refetch() },
  }
}
