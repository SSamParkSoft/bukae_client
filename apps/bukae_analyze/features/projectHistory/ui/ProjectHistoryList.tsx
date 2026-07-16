'use client'

import { useEffect, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { useAuthStore } from '@/store/useAuthStore'
import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { getProjectHistory } from '@/lib/services/projectHistory'
import { mapCompletedProjectHistoryPage } from '@/lib/services/mappers/projectHistoryMapper'

const PROJECT_HISTORY_PAGE_SIZE = 5
const PROJECT_HISTORY_CACHE_TTL_MS = 5 * 60 * 1000
const PROJECT_HISTORY_GC_TIME_MS = 10 * 60 * 1000

function projectHistoryQueryKey(userKey: string | null, page: number, size: number) {
  return ['project-history', userKey, page, size] as const
}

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

function parseUiPage(value: string | null): number {
  const parsed = Number.parseInt(value ?? '1', 10)
  if (!Number.isFinite(parsed) || parsed < 1) return 1
  return parsed
}

function visiblePageNumbers(currentPage: number, totalPages: number): number[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1)
  const start = Math.max(1, Math.min(currentPage - 2, totalPages - 4))
  return Array.from({ length: 5 }, (_, index) => start + index)
}

export function ProjectHistoryList() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const user = useAuthStore((state) => state.user)
  const userKey = user?.email ?? null
  const uiPage = parseUiPage(searchParams.get('page'))
  const apiPage = uiPage - 1
  const historyQuery = useQuery({
    queryKey: projectHistoryQueryKey(userKey, apiPage, PROJECT_HISTORY_PAGE_SIZE),
    queryFn: () => getProjectHistory({ page: apiPage, size: PROJECT_HISTORY_PAGE_SIZE }),
    select: mapCompletedProjectHistoryPage,
    enabled: userKey !== null,
    staleTime: PROJECT_HISTORY_CACHE_TTL_MS,
    gcTime: PROJECT_HISTORY_GC_TIME_MS,
  })
  const historyPage = historyQuery.data
  const items = historyPage?.items ?? []
  const totalPages = historyPage?.totalPages ?? 0
  const pages = useMemo(
    () => visiblePageNumbers(uiPage, totalPages),
    [totalPages, uiPage]
  )

  useEffect(() => {
    if (!historyPage?.hasNext) return
    const nextApiPage = historyPage.page + 1
    queryClient.prefetchQuery({
      queryKey: projectHistoryQueryKey(userKey, nextApiPage, PROJECT_HISTORY_PAGE_SIZE),
      queryFn: () => getProjectHistory({ page: nextApiPage, size: PROJECT_HISTORY_PAGE_SIZE }),
      staleTime: PROJECT_HISTORY_CACHE_TTL_MS,
      gcTime: PROJECT_HISTORY_GC_TIME_MS,
    })
  }, [historyPage?.hasNext, historyPage?.page, queryClient, userKey])

  useEffect(() => {
    if (!historyPage || historyPage.totalPages <= 0) return
    if (uiPage <= historyPage.totalPages) return
    router.replace(`/projects?page=${historyPage.totalPages}`)
  }, [historyPage, router, uiPage])

  const goToPage = (nextUiPage: number) => {
    const normalizedPage = Math.max(1, nextUiPage)
    router.push(`/projects?page=${normalizedPage}`)
  }

  if (historyQuery.isPending) {
    return (
      <div className="relative min-h-[440px]">
        <AnalysisLoadingOverlay
          visible
          contentClassName="translate-y-[6vh]"
          label="완료된 프로젝트를 불러오는 중입니다"
          stageLabel="잠시만 기다려 주세요."
        />
      </div>
    )
  }

  if (historyQuery.isError && !items.length) {
    return (
      <div className="rounded-2xl border border-red-400/30 bg-red-500/10 p-6 font-15-md text-red-100">
        완료된 프로젝트를 불러오지 못했습니다.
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
    <div className="space-y-5">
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

      {totalPages > 1 ? (
        <nav className="flex items-center justify-center gap-2" aria-label="프로젝트 히스토리 페이지">
          <button
            type="button"
            onClick={() => goToPage(uiPage - 1)}
            disabled={!historyPage?.hasPrevious}
            className="inline-flex h-9 items-center gap-1 rounded-full border border-white/10 px-3 font-13-md text-white/60 transition-colors hover:border-highlight/50 hover:text-highlight disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-white/10 disabled:hover:text-white/60"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.6} aria-hidden />
            이전
          </button>

          {pages[0] > 1 ? (
            <>
              <button
                type="button"
                onClick={() => goToPage(1)}
                className="h-9 min-w-9 rounded-full border border-white/10 px-3 font-13-md text-white/60 transition-colors hover:border-highlight/50 hover:text-highlight"
              >
                1
              </button>
              <span className="px-1 font-13-md text-white/35">...</span>
            </>
          ) : null}

          {pages.map((page) => (
            <button
              key={page}
              type="button"
              onClick={() => goToPage(page)}
              aria-current={page === uiPage ? 'page' : undefined}
              className={
                page === uiPage
                  ? 'h-9 min-w-9 rounded-full border border-highlight/70 bg-highlight/15 px-3 font-13-md text-highlight'
                  : 'h-9 min-w-9 rounded-full border border-white/10 px-3 font-13-md text-white/60 transition-colors hover:border-highlight/50 hover:text-highlight'
              }
            >
              {page}
            </button>
          ))}

          {pages.at(-1) && pages.at(-1)! < totalPages ? (
            <>
              <span className="px-1 font-13-md text-white/35">...</span>
              <button
                type="button"
                onClick={() => goToPage(totalPages)}
                className="h-9 min-w-9 rounded-full border border-white/10 px-3 font-13-md text-white/60 transition-colors hover:border-highlight/50 hover:text-highlight"
              >
                {totalPages}
              </button>
            </>
          ) : null}

          <button
            type="button"
            onClick={() => goToPage(uiPage + 1)}
            disabled={!historyPage?.hasNext}
            className="inline-flex h-9 items-center gap-1 rounded-full border border-white/10 px-3 font-13-md text-white/60 transition-colors hover:border-highlight/50 hover:text-highlight disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-white/10 disabled:hover:text-white/60"
          >
            다음
            <ChevronRight className="h-4 w-4" strokeWidth={1.6} aria-hidden />
          </button>
        </nav>
      ) : null}
    </div>
  )
}
