'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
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
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 font-15-md text-white/60">
        완료된 프로젝트를 불러오는 중입니다.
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
          className="group rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition-colors hover:border-highlight/50 hover:bg-white/[0.07]"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 space-y-2">
              <div className="truncate font-18-md text-white">{item.title}</div>
              {item.benchmarkUrl ? (
                <div className="truncate font-13-md text-white/45">{item.benchmarkUrl}</div>
              ) : null}
            </div>
            <div className="shrink-0 rounded-full border border-highlight/30 px-3 py-1 font-12-md text-highlight">
              열람 전용
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between font-13-md text-white/45">
            <span>{formatUpdatedAt(item.updatedAt)}</span>
            <span className="text-white/60 transition-colors group-hover:text-highlight">
              촬영가이드 보기
            </span>
          </div>
        </Link>
      ))}
    </div>
  )
}
