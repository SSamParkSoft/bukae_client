'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { AlertTriangle } from 'lucide-react'
import { InsufficientCreditErrorGate } from '@/components/errors/InsufficientCreditErrorGate'
import { PageErrorState } from '@/components/errors/PageErrorState'
import { PageState } from '@/components/layout/PageState'
import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { resolveAppError, type ResolvedAppError } from '@/lib/errors/appError'
import { reportOperationalError } from '@/lib/monitoring/clientOperationalReporter'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'
import { invalidateCreditSummary } from '@/lib/services/creditQuery'
import { createProject, submitBenchmark } from '@/lib/services/projects'
import { ServiceResponseError } from '@/lib/services/apiError'
import {
  clearAnalysisHandoff,
  getAnalysisHandoff,
} from '@/lib/storage/analysisHandoffStorage'
import { AnalysisPageProvider } from '../context/AnalysisPageContext'
import { getAnalysisCreditPreflight } from '../lib/getAnalysisCreditPreflight'
import { AnalysisPageContent } from './AnalysisPageContent'
import { storeProjectPlatformType } from '@/lib/storage/generationRequestStorage'

type SubmissionPhase = 'read_handoff' | 'credit_preflight' | 'create_project' | 'submit_benchmark'

interface HandoffStartFailure {
  error: unknown
  phase: SubmissionPhase
  projectId: string | null
  traceId: string
}

const handoffStartRequests = new Map<string, Promise<string>>()

function createHandoffStartFailure(
  error: unknown,
  {
    phase,
    projectId,
    traceId,
  }: {
    phase: SubmissionPhase
    projectId: string | null
    traceId: string
  }
): HandoffStartFailure {
  return {
    error,
    phase,
    projectId,
    traceId,
  }
}

function isHandoffStartFailure(error: unknown): error is HandoffStartFailure {
  return (
    typeof error === 'object' &&
    error !== null &&
    'error' in error &&
    'phase' in error &&
    'traceId' in error
  )
}

function createInsufficientCreditError(): ServiceResponseError {
  return new ServiceResponseError(
    '벤치마크 URL 제출 실패',
    402,
    JSON.stringify({
      code: 'U003',
      message: '보유 크레딧이 부족합니다.',
    })
  )
}

async function startAnalysisFromHandoff(handoffId: string): Promise<string> {
  let projectId: string | null = null
  let phase: SubmissionPhase = 'read_handoff'
  const traceId = createOperationalTraceId('benchmark-url-submit')

  try {
    const handoff = getAnalysisHandoff(handoffId)

    if (!handoff) {
      throw new Error('분석 요청 정보를 찾을 수 없습니다.')
    }

    phase = 'credit_preflight'
    const creditPreflight = await getAnalysisCreditPreflight()
    if (!creditPreflight.canStart) {
      throw createInsufficientCreditError()
    }

    phase = 'create_project'
    const project = await createProject()
    projectId = project.projectId

    phase = 'submit_benchmark'
    await submitBenchmark(project.projectId, handoff.sourceUrl)
    storeProjectPlatformType(project.projectId, handoff.platformType)

    trackVercelEvent('analysis_started', {
      projectId: project.projectId,
      source: 'benchmark_url_submission',
      feature: 'analysis',
      checkPoint: 'analysis_polling',
      flow: 'analysis',
      step: 'analysis_polling',
      traceId,
    })

    clearAnalysisHandoff(handoffId)
    return project.projectId
  } catch (error) {
    throw createHandoffStartFailure(error, {
      phase,
      projectId,
      traceId,
    })
  }
}

function getHandoffStartRequest(handoffId: string): Promise<string> {
  const currentRequest = handoffStartRequests.get(handoffId)

  if (currentRequest) {
    return currentRequest
  }

  const request = startAnalysisFromHandoff(handoffId).finally(() => {
    handoffStartRequests.delete(handoffId)
  })
  handoffStartRequests.set(handoffId, request)
  return request
}

export function AnalysisHandoffStart({ handoffId }: { handoffId: string }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState<ResolvedAppError | null>(null)
  const [startedProjectId, setStartedProjectId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function startAnalysis() {
      try {
        const projectId = await getHandoffStartRequest(handoffId)
        void invalidateCreditSummary(queryClient)

        if (!cancelled) {
          const nextPath = `/analysis?projectId=${encodeURIComponent(projectId)}`
          setStartedProjectId(projectId)
          router.replace(nextPath)
        }
      } catch (err) {
        if (cancelled) return
        void invalidateCreditSummary(queryClient)
        const failure = isHandoffStartFailure(err)
          ? err
          : createHandoffStartFailure(err, {
            phase: 'read_handoff',
            projectId: null,
            traceId: createOperationalTraceId('benchmark-url-submit'),
          })

        const diagnostic = reportOperationalError(failure.error, {
          eventName: 'analysis_failed',
          appErrorContext: 'benchmark_url_submit',
          projectId: failure.projectId,
          feature: 'analysis',
          checkPoint: 'benchmark_url_submit',
          traceId: failure.traceId,
          opsProperties: {
            source: 'benchmark_url_submission',
            phase: failure.phase,
            hasBenchmarkUrl: Boolean(getAnalysisHandoff(handoffId)?.sourceUrl),
          },
        })
        const appError = resolveAppError(failure.error, 'benchmark_url_submit')
        setError({
          ...appError,
          message: diagnostic.userMessage,
        })
      }
    }

    void startAnalysis()

    return () => {
      cancelled = true
    }
  }, [attempt, handoffId, queryClient, router])

  if (startedProjectId) {
    return (
      <AnalysisPageProvider
        key={startedProjectId}
        initialProjectId={startedProjectId}
      >
        <AnalysisPageContent />
      </AnalysisPageProvider>
    )
  }

  if (error) {
    return (
      <InsufficientCreditErrorGate error={error}>
        <PageState>
          <PageErrorState
            title={error.title}
            description={error.message}
            icon={AlertTriangle}
            actions={[
              {
                label: '다시 시도',
                onClick: () => {
                  setError(null)
                  setAttempt((value) => value + 1)
                },
              },
              { label: '처음으로', href: '/', variant: 'secondary' },
            ]}
          />
        </PageState>
      </InsufficientCreditErrorGate>
    )
  }

  return (
    <div className="relative flex min-w-0 flex-1 flex-col">
      <AnalysisLoadingOverlay
        visible
        label="분석을 준비하는 중입니다."
        stageLabel="레퍼런스 영상을 등록하고 분석 요청을 시작하고 있습니다."
      />
    </div>
  )
}
