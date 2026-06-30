'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { getProjectHistory } from '@/lib/services/projectHistory'
import {
  mapCompletedProjectHistory,
  type CompletedProjectHistoryItem,
} from '@/lib/services/mappers/projectHistoryMapper'

function formatUpdatedAt(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
}

function formatDuration(seconds: number | null): string | null {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) return null
  const totalSeconds = Math.round(seconds)
  const minutes = Math.floor(totalSeconds / 60)
  const remainingSeconds = totalSeconds % 60
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
}

export function ProjectHistoryList() {
  const [items, setItems] = useState<CompletedProjectHistoryItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void getProjectHistory()
      .then((history) => {
        if (cancelled) return
        setItems(mapCompletedProjectHistory(history))
        setErrorMessage(null)
      })
      .catch(() => {
        if (cancelled) return
        setErrorMessage('완료된 프로젝트를 불러오지 못했습니다.')
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  if (isLoading) {
    return (
      <div className="relative min-h-[440px]">
        <AnalysisLoadingOverlay
          visible
          label="완료된 프로젝트를 불러오는 중입니다"
          stageLabel="잠시만 기다려 주세요."
        />
      </div>
    )
  }

  if (errorMessage) {
    return (
      <div className="rounded-2xl border border-red-400/30 bg-red-500/10 p-6 font-15-md text-red-100">
        {errorMessage}
      </div>
    )
  }

  if (!items.length) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 font-15-md text-white/60">
        완료된 프로젝트가 아직 없어요.
      </div>
    )
  }

  return (
    <div className="grid gap-3">
      {items.map((item) => (
        <Link
          key={item.projectId}
          href={item.href}
          className="group grid gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition-colors hover:border-highlight/50 hover:bg-white/[0.07] sm:grid-cols-[168px_minmax(0,1fr)]"
        >
          <div className="space-y-3">
            <div className="font-13-md text-white/45">{formatUpdatedAt(item.updatedAt)}</div>
            <div className="flex aspect-video items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-highlight/25 via-white/[0.06] to-black/20">
              {item.thumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.thumbnailUrl}
                  alt={`${item.title} 썸네일`}
                  className="h-full w-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src="/logo.svg"
                  alt="bukae"
                  className="h-auto w-24 opacity-70"
                  loading="lazy"
                  decoding="async"
                />
              )}
            </div>
          </div>

          <div className="flex min-w-0 flex-col">
            <div className="truncate font-13-md text-white/45">
              {item.benchmarkUrl || 'URL 없음'}
            </div>
            <div className="mt-3 line-clamp-2 font-20-md leading-7 text-white">{item.mainText}</div>
            {formatDuration(item.durationSeconds) ? (
              <div className="mt-2 font-13-md text-white/45">
                {formatDuration(item.durationSeconds)}
              </div>
            ) : null}
            <div className="mt-auto flex justify-end pt-6">
              <span className="inline-flex items-center gap-2 font-14-md text-white/65 transition-colors group-hover:text-highlight">
                보러가기
                <ArrowRight className="h-4 w-5" strokeWidth={1.6} aria-hidden />
              </span>
            </div>
          </div>
        </Link>
      ))}
    </div>
  )
}
