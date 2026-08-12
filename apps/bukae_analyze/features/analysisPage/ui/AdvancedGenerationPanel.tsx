'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { resolveAppError, type ResolvedAppError } from '@/lib/errors/appError'
import {
  createDirectBenchmarkIdempotencyKey,
  startDirectBenchmarkGeneration,
} from '@/lib/services/advancedGenerations'
import { SHOOTING_GUIDE_SCRIPT_OUTPUT_PROFILE } from '@/lib/types/api/advancedGeneration'

function buildDirectGenerationPath(
  projectId: string,
  generationRequestId: string
): string {
  const params = new URLSearchParams({
    directGeneration: '1',
    projectId,
    generationRequestId,
  })
  return `/shooting-guide?${params.toString()}`
}

export function AdvancedGenerationPanel({
  projectId,
  benchmarkAnalysisId,
}: {
  projectId: string
  benchmarkAnalysisId: string
}) {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const [isStarting, setIsStarting] = useState(false)
  const [error, setError] = useState<ResolvedAppError | null>(null)

  const startDirectGeneration = async () => {
    if (isStarting) return

    setError(null)
    setIsStarting(true)

    try {
      const generation = await startDirectBenchmarkGeneration(
        projectId,
        {
          sourceType: 'BENCHMARK',
          benchmarkAnalysisId,
          outputProfile: SHOOTING_GUIDE_SCRIPT_OUTPUT_PROFILE,
        },
        createDirectBenchmarkIdempotencyKey()
      )
      router.replace(buildDirectGenerationPath(projectId, generation.generationRequestId))
    } catch (cause) {
      setError(resolveAppError(cause, 'generation_start'))
    } finally {
      setIsStarting(false)
    }
  }

  return (
    <div className="mt-4 border-t border-white/10 pt-4">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((current) => !current)}
        className="flex w-full items-center justify-between text-left text-sm font-medium text-white/80 transition-colors hover:text-white"
      >
        <span>고급 기능</span>
        <span aria-hidden>{isOpen ? '−' : '+'}</span>
      </button>

      {isOpen ? (
        <div className="mt-3 space-y-3">
          <button
            type="button"
            onClick={() => void startDirectGeneration()}
            disabled={isStarting}
            className="w-full rounded-lg border border-highlight/35 bg-highlight/10 px-4 py-3 text-left text-sm font-medium text-highlight transition-colors hover:border-highlight/60 hover:bg-highlight/15 disabled:cursor-wait disabled:opacity-60"
          >
            {isStarting ? '촬영가이드를 준비하는 중이에요' : '촬영가이드 생성하기'}
          </button>
          {error ? (
            <p role="alert" className="text-sm text-red-300">
              {error.message}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
