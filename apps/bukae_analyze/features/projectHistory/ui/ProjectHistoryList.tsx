'use client'

import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, ChevronLeft, ChevronRight, ListFilter } from 'lucide-react'
import { useAuthStore } from '@/store/useAuthStore'
import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { getHistory } from '@/lib/services/history'
import { mapHistoryPage } from '@/lib/services/mappers/historyMapper'
import type { ProjectHistorySort, ProjectPlatform } from '@/lib/types/domain/projectHistory'
import type { HistoryProjectItem, HistoryReferenceItem } from '@/lib/types/domain/history'
import type { ReferenceAnalysisStatus } from '@/lib/types/api/referenceIntelligence'
import { InstagramIcon, TikTokIcon, YouTubeShortsIcon } from '@/components/platform/PlatformIcons'

const PROJECT_HISTORY_PAGE_SIZE = 5
const PROJECT_HISTORY_CACHE_TTL_MS = 5 * 60 * 1000
const PROJECT_HISTORY_GC_TIME_MS = 10 * 60 * 1000

function projectHistoryQueryKey(
  userKey: string | null,
  platform: ProjectPlatform | null,
  sort: ProjectHistorySort,
  page: number,
  size: number
) {
  return ['project-history', userKey, platform, sort, page, size] as const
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

function formatExpiration(value: string | null, remainingDays: number | null): string {
  if (value === null || remainingDays === null) return '보관기간 적용 제외'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return `만료 · D-${remainingDays}`

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}.${month}.${day} 만료 · D-${remainingDays}`
}

function parsePlatform(value: string | null): ProjectPlatform | null {
  if (value === 'INSTAGRAM' || value === 'YOUTUBE' || value === 'TIKTOK') return value
  return null
}

function parseSort(value: string | null): ProjectHistorySort {
  return value === 'OLDEST' ? 'OLDEST' : 'NEWEST'
}

function buildProjectsUrl(
  searchParams: URLSearchParams,
  next: { platform: ProjectPlatform | null; sort: ProjectHistorySort; page: number }
): string {
  const params = new URLSearchParams(searchParams.toString())
  if (next.platform) params.set('platform', next.platform)
  else params.delete('platform')
  params.set('sort', next.sort)
  params.set('page', String(next.page))
  return `/projects?${params.toString()}`
}

const PLATFORM_FILTERS: Array<{
  value: ProjectPlatform | null
  label: string
  Icon: typeof ListFilter | typeof InstagramIcon | typeof TikTokIcon | typeof YouTubeShortsIcon
}> = [
  { value: null, label: '전체', Icon: ListFilter },
  { value: 'YOUTUBE', label: 'YouTube Shorts', Icon: YouTubeShortsIcon },
  { value: 'INSTAGRAM', label: 'Instagram', Icon: InstagramIcon },
  { value: 'TIKTOK', label: 'TikTok', Icon: TikTokIcon },
]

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

const REFERENCE_STATUS_LABELS: Record<ReferenceAnalysisStatus, string> = {
  QUEUED: '접수 대기',
  METADATA_PENDING: '메타데이터 확인 중',
  ANALYZING: '분석 중',
  PERSISTING: '결과 저장 중',
  COMPLETED: '완료',
  FAILED: '실패',
  EXPIRED: '만료',
}

const REFERENCE_IN_PROGRESS_STATUSES: ReferenceAnalysisStatus[] = [
  'QUEUED',
  'METADATA_PENDING',
  'ANALYZING',
  'PERSISTING',
]

function referencePlatformLabel(platform: ProjectPlatform): string {
  if (platform === 'YOUTUBE') return 'YouTube Shorts'
  if (platform === 'INSTAGRAM') return 'Instagram'
  return 'TikTok'
}

function referenceFailureLabel(failure: HistoryReferenceItem['reference']['failure']): string | null {
  if (!failure) return null
  if (failure === 'EXPIRED') return '분석 보관 기간이 만료되었습니다.'
  if (failure === 'DURATION_EXCEEDED') return '분석할 수 있는 영상 길이를 초과했습니다.'
  if (failure === 'UNSUPPORTED_PLATFORM') return '지원하지 않는 플랫폼의 레퍼런스입니다.'
  return '레퍼런스 분석을 완료하지 못했습니다.'
}

function ProjectHistoryCard({ item }: { item: HistoryProjectItem }) {
  return (
    <Link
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
            <div className="font-13-md text-white/45">썸네일 없음</div>
          )}
        </div>
      </div>

      <div className="flex min-w-0 flex-col">
        <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
          <div className="flex min-w-0 items-center gap-2">
            <div className="inline-flex shrink-0 items-center gap-1.5 font-12-md text-white/70">
              {item.platformType === 'YOUTUBE' ? <YouTubeShortsIcon /> : null}
              {item.platformType === 'INSTAGRAM' ? <InstagramIcon /> : null}
              {item.platformType === 'TIKTOK' ? <TikTokIcon /> : null}
              {item.platformLabel ?? '플랫폼 정보 없음'}
            </div>
            <div className="min-w-0 flex-1 truncate font-13-md text-white/45">
              {item.benchmarkUrl || 'URL 없음'}
            </div>
          </div>
          <div className={item.retentionStatus === 'ACTIVE' && item.remainingDays !== null && item.remainingDays > 0 && item.remainingDays <= 7 ? 'justify-self-end font-13-md text-red-300' : 'justify-self-end font-13-md text-white/45'}>
            {formatExpiration(item.expiresAt, item.remainingDays)}
          </div>
        </div>
        <div className="mt-3 line-clamp-2 font-20-md leading-7 text-white">
          {item.mainText ?? '메인 텍스트 없음'}
        </div>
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
  )
}

function ReferenceHistoryCard({ item }: { item: HistoryReferenceItem }) {
  const isInProgress = REFERENCE_IN_PROGRESS_STATUSES.includes(item.status)
  const failureLabel = referenceFailureLabel(item.reference.failure)

  return (
    <Link
      href={item.href}
      className="group grid gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition-colors hover:border-highlight/50 hover:bg-white/[0.07]"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1.5 font-12-md text-white/70">
          {item.reference.platform === 'YOUTUBE' ? <YouTubeShortsIcon /> : null}
          {item.reference.platform === 'INSTAGRAM' ? <InstagramIcon /> : null}
          {item.reference.platform === 'TIKTOK' ? <TikTokIcon /> : null}
          {referencePlatformLabel(item.reference.platform)}
        </div>
        <div className="font-13-md text-white/45">{formatUpdatedAt(item.reference.updatedAt)}</div>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="rounded-full border border-highlight/40 bg-highlight/10 px-2.5 py-1 font-12-md text-highlight">
          {isInProgress ? '진행 중' : REFERENCE_STATUS_LABELS[item.status]}
        </span>
        <span className="font-12-md text-white/55">{REFERENCE_STATUS_LABELS[item.status]}</span>
      </div>
      <div className="min-w-0 truncate font-20-md leading-7 text-white">
        {item.reference.title || '제목 없는 레퍼런스'}
      </div>
      {failureLabel ? (
        <div role="status" className="font-13-md text-red-200">
          {failureLabel}
        </div>
      ) : null}
      <div className="flex justify-end">
        <span className="inline-flex items-center gap-2 font-14-md text-white/65 transition-colors group-hover:text-highlight">
          {item.status === 'COMPLETED' ? '결과 보러가기' : '상태 확인하기'}
          <ArrowRight className="h-4 w-5" strokeWidth={1.6} aria-hidden />
        </span>
      </div>
    </Link>
  )
}

export function ProjectHistoryList() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const user = useAuthStore((state) => state.user)
  const userKey = user?.id ?? null
  const platform = parsePlatform(searchParams.get('platform'))
  const sort = parseSort(searchParams.get('sort'))
  const uiPage = parseUiPage(searchParams.get('page'))
  const apiPage = uiPage - 1
  const [showExpiredNotice] = useState(searchParams.get('notice') === 'project-expired')
  const historyQuery = useQuery({
    queryKey: projectHistoryQueryKey(userKey, platform, sort, apiPage, PROJECT_HISTORY_PAGE_SIZE),
    queryFn: () => getHistory({
      page: apiPage,
      size: PROJECT_HISTORY_PAGE_SIZE,
      platform: platform ?? undefined,
      sort,
    }),
    select: mapHistoryPage,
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
    if (searchParams.get('notice') !== 'project-expired') return
    const nextParams = new URLSearchParams(searchParams.toString())
    nextParams.delete('notice')
    router.replace(`/projects?${nextParams.toString()}`)
  }, [router, searchParams])

  useEffect(() => {
    if (!historyPage?.hasNext) return
    const nextApiPage = historyPage.page + 1
    queryClient.prefetchQuery({
      queryKey: projectHistoryQueryKey(userKey, platform, sort, nextApiPage, PROJECT_HISTORY_PAGE_SIZE),
      queryFn: () => getHistory({
        page: nextApiPage,
        size: PROJECT_HISTORY_PAGE_SIZE,
        platform: platform ?? undefined,
        sort,
      }),
      staleTime: PROJECT_HISTORY_CACHE_TTL_MS,
      gcTime: PROJECT_HISTORY_GC_TIME_MS,
    })
  }, [historyPage?.hasNext, historyPage?.page, platform, queryClient, sort, userKey])

  useEffect(() => {
    if (!historyPage || historyPage.totalPages <= 0) return
    if (uiPage <= historyPage.totalPages) return
    router.replace(buildProjectsUrl(searchParams, { platform, sort, page: historyPage.totalPages }))
  }, [historyPage, platform, router, searchParams, sort, uiPage])

  const goToPage = (nextUiPage: number) => {
    const normalizedPage = Math.max(1, nextUiPage)
    router.push(buildProjectsUrl(searchParams, { platform, sort, page: normalizedPage }))
  }

  const filterControls = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2" aria-label="분석 기록 플랫폼 필터">
        {PLATFORM_FILTERS.map(({ value, label, Icon }) => (
          <button
            key={label}
            type="button"
            aria-pressed={platform === value}
            onClick={() => router.push(buildProjectsUrl(searchParams, { platform: value, sort, page: 1 }))}
            className={platform === value
              ? 'inline-flex h-9 items-center gap-1.5 rounded-full border border-highlight/70 bg-highlight/15 px-3 font-12-md text-highlight'
              : 'inline-flex h-9 items-center gap-1.5 rounded-full border border-white/10 px-3 font-12-md text-white/70 transition-colors hover:border-highlight/50 hover:text-highlight'}
          >
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      <label className="inline-flex items-center gap-2 font-13-md text-white/60">
        <span>정렬</span>
        <select
          aria-label="분석 기록 정렬"
          value={sort}
          onChange={(event) => router.push(buildProjectsUrl(searchParams, {
            platform,
            sort: event.target.value as ProjectHistorySort,
            page: 1,
          }))}
          className="h-9 rounded-lg border border-white/10 bg-white/[0.04] px-3 font-13-md text-white outline-none focus:border-highlight/60"
        >
          <option value="NEWEST">최신순</option>
          <option value="OLDEST">오래된순</option>
        </select>
      </label>
    </div>
  )

  const expirationNotice = showExpiredNotice ? (
    <div role="alert" className="rounded-2xl border border-red-400/30 bg-red-500/10 p-4 font-14-md text-red-100">
      보관기간이 만료되어 삭제된 프로젝트입니다
    </div>
  ) : null

  if (historyQuery.isPending) {
    return (
      <div className="relative min-h-[440px]">
        {expirationNotice}
        {filterControls}
        <AnalysisLoadingOverlay
          visible
          contentClassName="translate-y-[6vh]"
          label="분석 기록을 불러오는 중입니다"
          stageLabel="잠시만 기다려 주세요."
        />
      </div>
    )
  }

  if (historyQuery.isError && !items.length) {
    return (
      <div className="space-y-5">
        {expirationNotice}
        {filterControls}
        <div className="rounded-2xl border border-red-400/30 bg-red-500/10 p-6 font-15-md text-red-100">
          분석 기록을 불러오지 못했습니다.
        </div>
      </div>
    )
  }

  if (!items.length) {
    return (
      <div className="space-y-5">
        {expirationNotice}
        {filterControls}
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 font-15-md text-white/60">
          현재 필터에 해당하는 분석 기록이 아직 없어요.
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {expirationNotice}
      {filterControls}
      <div className="grid gap-3">
        {items.map((item) => item.itemType === 'PROJECT'
          ? <ProjectHistoryCard key={item.itemId} item={item} />
          : <ReferenceHistoryCard key={item.itemId} item={item} />)}
      </div>

      {totalPages > 1 ? (
        <nav className="flex items-center justify-center gap-2" aria-label="분석 기록 페이지">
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
