'use client'

import { useCallback, useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Pause, Play, RefreshCcw } from 'lucide-react'

export function AutoRefresh({
  intervalSeconds = 300,
  loadedAtLabel,
}: {
  intervalSeconds?: number
  loadedAtLabel?: string
}) {
  const router = useRouter()
  const [enabled, setEnabled] = useState(false)
  const [isPending, startTransition] = useTransition()

  const refresh = useCallback(() => {
    startTransition(() => {
      router.refresh()
    })
  }, [router])

  const toggleAutoRefresh = useCallback(() => {
    const next = !enabled

    setEnabled(next)

    if (next && document.visibilityState === 'visible') {
      refresh()
    }
  }, [enabled, refresh])

  useEffect(() => {
    if (!enabled) return

    const id = setInterval(() => {
      if (document.visibilityState === 'visible') {
        refresh()
      }
    }, intervalSeconds * 1000)

    return () => clearInterval(id)
  }, [enabled, intervalSeconds, refresh])

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-white/50">
      <button
        type="button"
        onClick={refresh}
        disabled={isPending}
        className="inline-flex h-9 items-center gap-2 rounded-md border border-white/15 px-3 font-medium text-white/75 transition hover:bg-white/10 disabled:cursor-wait disabled:opacity-60"
      >
        <RefreshCcw className={`size-4 ${isPending ? 'animate-spin' : ''}`} />
        정보 주입
      </button>
      <button
        type="button"
        onClick={toggleAutoRefresh}
        className="inline-flex h-9 items-center gap-2 rounded-md border border-white/15 px-3 font-medium text-white/75 transition hover:bg-white/10"
      >
        {enabled ? <Pause className="size-4" /> : <Play className="size-4" />}
        자동 {enabled ? 'ON' : 'OFF'}
      </button>
      {loadedAtLabel ? <span>마지막 주입: {loadedAtLabel}</span> : null}
    </div>
  )
}
