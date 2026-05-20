'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { reportOperationalError } from '@/lib/monitoring/clientOperationalReporter'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'
import { createProject, submitBenchmark } from '@/lib/services/projects'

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
    let projectId: string | null = null
    const traceId = createOperationalTraceId('benchmark-url-submit')
    try {
      const project = await createProject()
      projectId = project.projectId
      await submitBenchmark(project.projectId, benchmarkUrl.trim())
      trackVercelEvent('analysis_started', {
        projectId: project.projectId,
        source: 'benchmark_url_submission',
        feature: 'analysis',
        checkPoint: 'benchmark_url_submit',
        flow: 'analysis',
        step: 'benchmark_url_submit',
        traceId,
      })
      router.push(`/analysis?projectId=${encodeURIComponent(project.projectId)}`)
    } catch (err) {
      const diagnostic = reportOperationalError(err, {
        eventName: 'analysis_failed',
        appErrorContext: 'benchmark_url_submit',
        projectId,
        feature: 'analysis',
        checkPoint: 'benchmark_url_submit',
        traceId,
        opsProperties: {
          source: 'benchmark_url_submission',
          phase: projectId ? 'submit_benchmark' : 'create_project',
          hasBenchmarkUrl: Boolean(benchmarkUrl.trim()),
        },
      })
      setSubmitError(diagnostic.userMessage)
    } finally {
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
