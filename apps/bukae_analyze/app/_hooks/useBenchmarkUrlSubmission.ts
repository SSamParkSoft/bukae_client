'use client'

import { useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getAnalysisCreditPreflight } from '@/features/analysisPage/lib/getAnalysisCreditPreflight'
import { createAppError, resolveAppError, type ResolvedAppError } from '@/lib/errors/appError'
import { reportOperationalError } from '@/lib/monitoring/clientOperationalReporter'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'
import { createAnalysisHandoff } from '@/lib/storage/analysisHandoffStorage'
import { getSupportedVideoPlatform } from '@/lib/utils/supportedVideoUrl'

export function useBenchmarkUrlSubmission() {
  const router = useRouter()
  const [benchmarkUrl, setBenchmarkUrl] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submissionError, setSubmissionError] = useState<ResolvedAppError | null>(null)

  const dismissSubmissionError = useCallback(() => {
    setSubmissionError(null)
    setSubmitError(null)
  }, [])

  const changeBenchmarkUrl = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBenchmarkUrl(e.target.value)
    setSubmitError(null)
    setSubmissionError(null)
  }

  const submitBenchmarkUrl = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!benchmarkUrl.trim() || isSubmitting) return

    setIsSubmitting(true)
    setSubmitError(null)
    setSubmissionError(null)
    const traceId = createOperationalTraceId('benchmark-url-submit')
    let phase: 'credit_preflight' | 'handoff' = 'credit_preflight'

    try {
      const creditPreflight = await getAnalysisCreditPreflight()
      if (!creditPreflight.canStart) {
        setSubmissionError(createAppError('insufficient_credit', 'benchmark_url_submit'))
        setIsSubmitting(false)
        return
      }

      phase = 'handoff'
      const platformType = getSupportedVideoPlatform(benchmarkUrl.trim())
      if (!platformType) {
        throw new Error('지원 플랫폼을 확인하지 못했습니다.')
      }
      const handoffId = createAnalysisHandoff(benchmarkUrl.trim(), platformType)

      if (!handoffId) {
        throw new Error('분석 요청 정보를 저장하지 못했습니다.')
      }

      router.push(`/analysis?handoff=${encodeURIComponent(handoffId)}`)
    } catch (err) {
      const appError = resolveAppError(err, 'benchmark_url_submit')
      const diagnostic = reportOperationalError(err, {
        eventName: 'analysis_failed',
        appErrorContext: 'benchmark_url_submit',
        projectId: null,
        feature: 'analysis',
        checkPoint: 'benchmark_url_submit',
        traceId,
        opsProperties: {
          source: 'benchmark_url_submission',
          phase,
          hasBenchmarkUrl: Boolean(benchmarkUrl.trim()),
        },
      })
      setSubmissionError(appError)
      setSubmitError(diagnostic.userMessage)
      setIsSubmitting(false)
    }
  }

  return {
    benchmarkUrl,
    changeBenchmarkUrl,
    submitBenchmarkUrl,
    isSubmitting,
    submitError,
    submissionError,
    dismissSubmissionError,
  }
}
