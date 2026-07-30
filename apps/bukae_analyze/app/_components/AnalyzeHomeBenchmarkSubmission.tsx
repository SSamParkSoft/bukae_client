'use client'

import Link from 'next/link'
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
      <Link
        href="/reference"
        className="mb-4 block rounded-2xl border border-highlight/40 bg-highlight/10 px-5 py-4 text-center font-14-bd text-highlight transition-colors hover:bg-highlight/20"
      >
        레퍼런스 인텔리전스로 분석 시작하기
      </Link>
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
