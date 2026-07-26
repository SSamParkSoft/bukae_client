'use client'

import { useEffect, useState } from 'react'
import { Send } from 'lucide-react'
import { SupportedVideoUrlSchema } from '@/lib/utils/supportedVideoUrl'
import { InstagramIcon, TikTokIcon, YouTubeShortsIcon } from '@/components/platform/PlatformIcons'

const URL_PLACEHOLDER =
  'YouTube | Instagram | TikTok 레퍼런스 숏폼 URL를 입력하세요.'

const URL_SUBMISSION_META = {
  supportedPlatformsLabel: 'Supported platforms',
  supportedPlatforms: [
    {
      name: 'YouTube Shorts',
      icon: YouTubeShortsIcon,
    },
    {
      name: 'Instagram',
      icon: InstagramIcon,
    },
    {
      name: 'TikTok',
      icon: TikTokIcon,
    },
  ],
  poweredByLabel: 'Powered by',
  poweredBy: {
    name: 'GEMINI',
    icon: GoogleIcon,
  },
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
      <path
        d="M21.6 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5.4c-.2 1.2-.9 2.3-2 3v2.4h3.1c1.8-1.7 3.1-4.1 3.1-7.1Z"
        fill="#4285F4"
      />
      <path
        d="M12 22c2.7 0 5-.9 6.6-2.5l-3.1-2.4c-.9.6-2 1-3.5 1-2.7 0-4.9-1.8-5.7-4.2H3.1v2.5C4.7 19.7 8.1 22 12 22Z"
        fill="#34A853"
      />
      <path
        d="M6.3 13.9c-.2-.6-.3-1.2-.3-1.9s.1-1.3.3-1.9V7.6H3.1C2.4 8.9 2 10.4 2 12s.4 3.1 1.1 4.4l3.2-2.5Z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.8-2.8C16.9 3 14.7 2 12 2 8.1 2 4.7 4.3 3.1 7.6l3.2 2.5C7.1 7.7 9.3 5.9 12 5.9Z"
        fill="#EA4335"
      />
    </svg>
  )
}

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
  const [isHydrated, setIsHydrated] = useState(false)
  const displayedError = validationError ?? submitError
  const hasError = Boolean(displayedError)

  useEffect(() => {
    setIsHydrated(true)
  }, [])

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
            disabled={isSubmitting || !isHydrated}
          />
          <button
            type="submit"
            disabled={isSubmitting || !isHydrated}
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
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-2 text-white/60">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="font-12-md uppercase text-white/40">
            {URL_SUBMISSION_META.supportedPlatformsLabel}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {URL_SUBMISSION_META.supportedPlatforms.map(({ name, icon: Icon }) => (
              <span
                key={name}
                className="inline-flex h-8 items-center gap-1.5 font-12-md text-white/80"
              >
                <Icon />
                {name}
              </span>
            ))}
          </div>
        </div>
        <p className="inline-flex items-center gap-1.5 font-12-md uppercase text-white/40">
          {URL_SUBMISSION_META.poweredByLabel}
          <URL_SUBMISSION_META.poweredBy.icon />
          <span className="text-white/70">{URL_SUBMISSION_META.poweredBy.name}</span>
        </p>
      </div>
    </form>
  )
}
