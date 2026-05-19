'use client'

import { useState } from 'react'
import { Send } from 'lucide-react'
import { SupportedVideoUrlSchema } from '@/lib/utils/supportedVideoUrl'

const URL_PLACEHOLDER =
  'YouTube | Instagram | TikTok 레퍼런스 숏폼 URL를 입력하세요.'

export function BenchmarkUrlSubmissionForm({
  benchmarkUrl,
  onBenchmarkUrlChange,
  onSubmitBenchmarkUrl,
  isSubmitting = false,
  submitError = null,
}: {
  benchmarkUrl: string
  onBenchmarkUrlChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  onSubmitBenchmarkUrl: (e: React.FormEvent<HTMLFormElement>) => void
  isSubmitting?: boolean
  submitError?: string | null
}) {
  const [validationError, setValidationError] = useState<string | null>(null)
  const displayedError = validationError ?? submitError
  const hasError = Boolean(displayedError)

  const validateUrl = (value: string): string | null => {
    if (!value.trim()) return null

    const result = SupportedVideoUrlSchema.safeParse(value)

    return result.success
      ? null
      : result.error.issues[0]?.message ?? '올바른 영상 URL을 입력해주세요.'
  }

  const handleBenchmarkUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onBenchmarkUrlChange(e)

    if (validationError) {
      setValidationError(validateUrl(e.target.value))
    }
  }

  const handleSubmitBenchmarkUrl = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    const error = validateUrl(benchmarkUrl)
    if (error) {
      setValidationError(error)
      return
    }

    setValidationError(null)
    onSubmitBenchmarkUrl(e)
  }

  return (
    <form onSubmit={handleSubmitBenchmarkUrl} className="w-[70%] max-w-[1360px]">
      <label htmlFor="url-input" className="sr-only">
        레퍼런스 숏폼 URL
      </label>
      <div className={`border bg-white/10 backdrop-blur-[5px] ${hasError ? 'border-red-300/70' : 'border-white/10'}`} style={{ borderRadius: 'clamp(48px, 3.33vw, 64px)', paddingTop: 'clamp(8px, 0.625vw, 12px)', paddingBottom: 'clamp(8px, 0.625vw, 12px)', paddingLeft: 'clamp(24px, 1.67vw, 32px)', paddingRight: 'clamp(16px, 1.25vw, 24px)' }}>
        <div className="flex items-center" style={{ minHeight: 'clamp(48px, 3.33vw, 64px)', gap: 'clamp(8px, 0.625vw, 12px)' }}>
          <input
            id="url-input"
            type="url"
            value={benchmarkUrl}
            onChange={handleBenchmarkUrlChange}
            placeholder={URL_PLACEHOLDER}
            className="min-w-0 flex-1 bg-transparent font-20-rg text-white outline-none placeholder:text-white/60 2xl:font-24-rg disabled:opacity-50"
            autoComplete="url"
            inputMode="url"
            disabled={isSubmitting}
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/40 disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ width: 'clamp(40px, 2.5vw, 48px)', height: 'clamp(40px, 2.5vw, 48px)' }}
            aria-label="분석 시작"
          >
            <Send style={{ width: 'clamp(24px, 1.67vw, 32px)', height: 'clamp(24px, 1.67vw, 32px)' }} strokeWidth={1.25} aria-hidden />
          </button>
        </div>
      </div>
      {displayedError ? (
        <p
          role="alert"
          className="mt-4 px-8 font-16-md text-red-300"
        >
          {displayedError}
        </p>
      ) : null}
      <p className="mt-3 inline-flex rounded-full border border-highlight/30 bg-highlight/10 px-4 py-2 font-14-md text-highlight">
        1분 30초 이하 길이의 영상을 첨부해 주세요.
      </p>
    </form>
  )
}
