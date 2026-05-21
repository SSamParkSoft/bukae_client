'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { reportOperationalError } from '@/lib/monitoring/clientOperationalReporter'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'
import { createAnalysisHandoff } from '@/lib/storage/analysisHandoffStorage'

export function useBenchmarkUrlSubmission() {
  const router = useRouter()
  const [benchmarkUrl, setBenchmarkUrl] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const changeBenchmarkUrl = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBenchmarkUrl(e.target.value)
    setSubmitError(null)
  }

  const submitBenchmarkUrl = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!benchmarkUrl.trim() || isSubmitting) return

    setIsSubmitting(true)
    setSubmitError(null)
    const traceId = createOperationalTraceId('benchmark-url-submit')

    try {
      const handoffId = createAnalysisHandoff(benchmarkUrl.trim())

      if (!handoffId) {
        throw new Error('분석 요청 정보를 저장하지 못했습니다.')
      }

      router.push(`/analysis?handoff=${encodeURIComponent(handoffId)}`)
    } catch (err) {
      const diagnostic = reportOperationalError(err, {
        eventName: 'analysis_failed',
        appErrorContext: 'benchmark_url_submit',
        projectId: null,
        feature: 'analysis',
        checkPoint: 'benchmark_url_submit',
        traceId,
        opsProperties: {
          source: 'benchmark_url_submission',
          phase: 'handoff',
          hasBenchmarkUrl: Boolean(benchmarkUrl.trim()),
        },
      })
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
  }
}
