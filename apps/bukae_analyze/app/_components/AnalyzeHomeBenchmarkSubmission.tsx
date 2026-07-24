'use client'

import { BenchmarkUrlSubmissionForm } from '@/app/_components/BenchmarkUrlSubmissionForm'
import { useBenchmarkUrlSubmission } from '@/app/_hooks/useBenchmarkUrlSubmission'
import { InsufficientCreditErrorGate } from '@/components/errors/InsufficientCreditErrorGate'

export function AnalyzeHomeBenchmarkSubmission() {
  const {
    benchmarkUrl,
    changeBenchmarkUrl,
    submitBenchmarkUrl,
    isSubmitting,
    submitError,
    submissionError,
    dismissSubmissionError,
  } = useBenchmarkUrlSubmission()

  return (
    <InsufficientCreditErrorGate
      error={submissionError}
      onDismiss={dismissSubmissionError}
    >
      <BenchmarkUrlSubmissionForm
        benchmarkUrl={benchmarkUrl}
        onBenchmarkUrlChange={changeBenchmarkUrl}
        onSubmitBenchmarkUrl={submitBenchmarkUrl}
        isSubmitting={isSubmitting}
        submitError={submitError}
      />
    </InsufficientCreditErrorGate>
  )
}
