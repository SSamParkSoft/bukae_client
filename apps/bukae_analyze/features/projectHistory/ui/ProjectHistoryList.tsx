'use client'

import { useEffect, useRef, useState } from 'react'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, Check, ChevronDown, ListFilter, MoreHorizontal, RotateCcw, X } from 'lucide-react'
import { useAuthStore } from '@/store/useAuthStore'
import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { getHistory, createCommonHistory, updateHistoryItem, updateHistoryItems } from '@/lib/services/history'
import { mapHistoryPage } from '@/lib/services/mappers/historyMapper'
import type { HistoryItem, HistoryReferenceItem } from '@/lib/types/domain/history'
import type { ProjectHistorySort, ProjectPlatform } from '@/lib/types/domain/projectHistory'
import type { ReferenceAnalysisStatus } from '@/lib/types/api/referenceIntelligence'
import { useReferenceCategories } from '@/features/referenceIntelligence/hooks/useReferenceIntelligence'
import { InstagramIcon, TikTokIcon, YouTubeShortsIcon } from '@/components/platform/PlatformIcons'
import { isCommonSelectionEligible, selectionCountLabel, selectAllGalleryItems, toggleGallerySelection } from '../lib/gallerySelection'

const PAGE_SIZE = 20
const QUERY_STALE_TIME = 5 * 60 * 1000
const QUERY_GC_TIME = 10 * 60 * 1000

const REFERENCE_STATUS_LABELS: Record<ReferenceAnalysisStatus, string> = {
  QUEUED: '접수 대기',
  METADATA_PENDING: '메타데이터 확인 중',
  ANALYZING: '분석 중',
  PERSISTING: '결과 저장 중',
  COMPLETED: '완료',
  FAILED: '실패',
  EXPIRED: '만료',
}

const IN_PROGRESS_STATUSES = new Set<ReferenceAnalysisStatus>([
  'QUEUED',
  'METADATA_PENDING',
  'ANALYZING',
  'PERSISTING',
])

const PLATFORM_FILTERS: Array<{ value: ProjectPlatform | null; label: string; Icon: typeof ListFilter | typeof InstagramIcon | typeof TikTokIcon | typeof YouTubeShortsIcon }> = [
  { value: null, label: '전체', Icon: ListFilter },
  { value: 'YOUTUBE', label: 'YouTube Shorts', Icon: YouTubeShortsIcon },
  { value: 'INSTAGRAM', label: 'Instagram', Icon: InstagramIcon },
  { value: 'TIKTOK', label: 'TikTok', Icon: TikTokIcon },
]

function parsePlatform(value: string | null): ProjectPlatform | null {
  return value === 'INSTAGRAM' || value === 'YOUTUBE' || value === 'TIKTOK' ? value : null
}

function parseSort(value: string | null): ProjectHistorySort {
  return value === 'OLDEST' ? 'OLDEST' : 'NEWEST'
}

function isUuid(value: string | null): value is string {
  return Boolean(value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value))
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit' })
}

function formatDuration(value: number | null): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null
  const seconds = Math.round(value)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

function formatExpiration(value: string | null, remainingDays: number | null): string | null {
  if (!value || remainingDays === null) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return `만료 · D-${remainingDays}`
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')} 만료 · D-${remainingDays}`
}

function platformLabel(value: ProjectPlatform | null): string {
  if (value === 'YOUTUBE') return 'YouTube Shorts'
  if (value === 'INSTAGRAM') return 'Instagram'
  if (value === 'TIKTOK') return 'TikTok'
  return '플랫폼 정보 없음'
}

function itemPlatform(item: HistoryItem): ProjectPlatform | null {
  if (item.itemType === 'PROJECT') return item.platformType
  if (item.itemType === 'REFERENCE') return item.reference.platform
  return item.common.platforms[0] ?? null
}

function itemTitle(item: HistoryItem): string {
  if (item.itemType === 'PROJECT') return item.title
  if (item.itemType === 'REFERENCE') return item.reference.title || '제목 없는 레퍼런스'
  return item.common.title?.trim() || '공통 분석'
}

function itemThumbnail(item: HistoryItem): string | null {
  if (item.itemType === 'PROJECT') return item.thumbnailUrl
  if (item.itemType === 'REFERENCE') return item.reference.thumbnailUrl
  return item.common.thumbnailMosaic[0]?.thumbnailUrl ?? null
}

function statusLabel(item: HistoryItem): string {
  if (item.itemType === 'PROJECT') return '완료'
  return REFERENCE_STATUS_LABELS[item.status]
}

function referenceFailureLabel(item: HistoryReferenceItem): string | null {
  if (!item.reference.failure) return null
  if (item.reference.failure === 'EXPIRED') return '분석 보관 기간이 만료되었습니다.'
  if (item.reference.failure === 'DURATION_EXCEEDED') return '분석할 수 있는 영상 길이를 초과했습니다.'
  if (item.reference.failure === 'UNSUPPORTED_PLATFORM') return '지원하지 않는 플랫폼의 레퍼런스입니다.'
  return '레퍼런스 분석을 완료하지 못했습니다.'
}

function itemIsInProgress(item: HistoryItem): boolean {
  return item.itemType !== 'PROJECT' && IN_PROGRESS_STATUSES.has(item.status)
}

function ItemCard({ item, selected, onToggle }: { item: HistoryItem; selected: boolean; onToggle: () => void }) {
  const platform = itemPlatform(item)
  const thumbnail = itemThumbnail(item)
  const title = itemTitle(item)
  const duration = item.itemType === 'PROJECT' ? formatDuration(item.durationSeconds) : null
  const inProgress = itemIsInProgress(item)
  const failed = item.status === 'FAILED' || item.status === 'EXPIRED'

  return (
    <article className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] transition-colors hover:border-highlight/50 focus-within:border-highlight/70">
      <Link href={item.href} className="block aspect-[9/16] min-h-[250px] bg-gradient-to-br from-highlight/20 via-white/[0.06] to-black/30">
        {item.itemType === 'COMMON' && item.common.thumbnailMosaic.length > 0 ? (
          <div className="grid h-full grid-cols-2 gap-0.5 bg-black/30">
            {item.common.thumbnailMosaic.map((slot) => (
              <div key={slot.sourceId} className="min-h-0 bg-gradient-to-br from-highlight/20 via-white/[0.06] to-black/30">
                {slot.thumbnailUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={slot.thumbnailUrl} alt={`${platformLabel(slot.platform)} 공통 분석 썸네일`} className="h-full w-full object-cover" loading="lazy" decoding="async" />
                ) : <div className="flex h-full items-center justify-center px-2 text-center font-11-rg text-white/55">{platformLabel(slot.platform)} 미리보기 없음</div>}
              </div>
            ))}
          </div>
        ) : thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumbnail} alt={`${title} 썸네일`} className="h-full w-full object-cover" loading="lazy" decoding="async" />
        ) : (
          <div className="flex h-full items-center justify-center px-3 text-center font-13-md text-white/45">
            <span>썸네일 없음</span>
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 space-y-2 bg-gradient-to-t from-black/90 via-black/65 to-transparent p-3 pt-12">
          <div className="flex items-center justify-between gap-2 font-12-md text-white/70">
            <span>{platformLabel(platform)}</span>
            <span>{formatDate(item.occurredAt)}</span>
          </div>
          <h3 className="line-clamp-2 font-15-bd leading-5 text-white">{title}</h3>
          {duration ? <span className="font-12-rg text-white/60">{duration}</span> : null}
          {item.itemType === 'PROJECT' && item.benchmarkUrl ? <p className="truncate font-11-rg text-white/55">{item.benchmarkUrl}</p> : null}
          {item.itemType === 'PROJECT' ? <p className="line-clamp-2 font-12-rg text-white/65">{item.mainText ?? '메인 텍스트 없음'}</p> : null}
          {item.itemType === 'PROJECT' && item.memo ? <p className="line-clamp-2 font-12-rg text-white/65">{item.memo}</p> : null}
          {item.itemType === 'REFERENCE' && item.reference.memo ? <p className="line-clamp-2 font-12-rg text-white/65">{item.reference.memo}</p> : null}
          {item.itemType === 'REFERENCE' && referenceFailureLabel(item) ? <p role="status" className="font-11-rg text-red-200">{referenceFailureLabel(item)}</p> : null}
          {item.itemType === 'PROJECT' ? <span className={`font-11-rg ${formatExpiration(item.expiresAt, item.remainingDays) && item.remainingDays !== null && item.remainingDays <= 7 ? 'text-red-300 justify-self-end' : 'text-white/55'}`}>{formatExpiration(item.expiresAt, item.remainingDays) ?? (item.retentionStatus === 'LEGACY_EXEMPT' ? '보관기간 적용 제외' : '')}</span> : null}
          {item.itemType !== 'PROJECT' ? <span className="font-11-rg text-white/60">{statusLabel(item)}</span> : null}
        </div>
        <span className={`absolute left-3 top-3 rounded-full px-2 py-1 font-11-md ${inProgress ? 'bg-blue-400/20 text-blue-100' : failed ? 'bg-red-400/20 text-red-100' : 'bg-emerald-400/20 text-emerald-100'}`}>
          {inProgress ? '진행 중' : statusLabel(item)}
        </span>
        <span className="pointer-events-none absolute inset-0 hidden items-center justify-center bg-black/20 opacity-0 transition-opacity group-hover:flex group-hover:opacity-100 group-focus-within:flex group-focus-within:opacity-100">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/65 px-3 py-2 font-12-md text-white">열어보기 <ArrowRight className="size-3.5" aria-hidden /></span>
        </span>
      </Link>
      <label className="absolute left-3 top-3 z-10 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-black/60 px-2 py-1.5 font-11-md text-white backdrop-blur-sm">
        <input type="checkbox" checked={selected} onChange={onToggle} aria-label={`${title} 선택`} className="sr-only" />
        <span aria-hidden className={`inline-flex size-4 items-center justify-center rounded border ${selected ? 'border-highlight bg-highlight text-black' : 'border-white/60 bg-black/20'}`}>
          {selected ? <Check className="size-3" strokeWidth={3} /> : null}
        </span>
        <span className="sr-only">{selected ? '선택됨' : '선택 안 됨'}</span>
      </label>
      <CardMenu item={item} />
    </article>
  )
}

function CardMenu({ item }: { item: HistoryItem }) {
  const queryClient = useQueryClient()
  const user = useAuthStore((state) => state.user)
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)

  const rename = async () => {
    const nextTitle = window.prompt('새 제목을 입력하세요', itemTitle(item))?.trim()
    if (!nextTitle || pending) return
    setPending(true)
    try {
      await updateHistoryItem(item.itemType, item.itemId, { title: nextTitle })
      await queryClient.invalidateQueries({ queryKey: ['project-history', user?.id ?? null] })
      setOpen(false)
    } finally {
      setPending(false)
    }
  }

  const hide = async () => {
    if (pending) return
    setPending(true)
    try {
      await updateHistoryItem(item.itemType, item.itemId, { visibility: 'HIDDEN' })
      await queryClient.invalidateQueries({ queryKey: ['project-history', user?.id ?? null] })
      setOpen(false)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="absolute right-3 top-3 z-10">
      <button type="button" aria-label={`${itemTitle(item)} 메뉴`} aria-expanded={open} onClick={(event) => { event.preventDefault(); event.stopPropagation(); setOpen((value) => !value) }} className="inline-flex size-8 items-center justify-center rounded-lg bg-black/60 text-white backdrop-blur-sm hover:bg-black/80">
        <MoreHorizontal className="size-4" aria-hidden />
      </button>
      {open ? (
        <div role="menu" className="absolute right-0 top-10 min-w-28 rounded-xl border border-white/15 bg-[#202020] p-1 shadow-xl">
          <button type="button" role="menuitem" disabled={pending} onClick={() => void rename()} className="block w-full rounded-lg px-3 py-2 text-left font-12-md text-white hover:bg-white/10 disabled:opacity-50">이름 바꾸기</button>
          <button type="button" role="menuitem" disabled={pending} onClick={() => void hide()} className="block w-full rounded-lg px-3 py-2 text-left font-12-md text-red-100 hover:bg-red-400/10 disabled:opacity-50">숨기기</button>
        </div>
      ) : null}
    </div>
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
  const categoryId = isUuid(searchParams.get('categoryId')) ? searchParams.get('categoryId') : null
  const [draftCategoryId, setDraftCategoryId] = useState(categoryId)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [undoItems, setUndoItems] = useState<HistoryItem[]>([])
  const [isUndoing, setIsUndoing] = useState(false)
  const showExpiredNotice = searchParams.get('notice') === 'project-expired'
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null)
  const { categories, isLoading: isCategoriesLoading } = useReferenceCategories()
  const historyQuery = useInfiniteQuery({
    queryKey: ['project-history', userKey, platform, categoryId, sort],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => getHistory({ page: pageParam, size: PAGE_SIZE, platform: platform ?? undefined, categoryId: categoryId ?? undefined, sort }),
    getNextPageParam: (lastPage) => lastPage.hasNext ? lastPage.page + 1 : undefined,
    select: (data) => ({ ...data, pages: data.pages.map(mapHistoryPage) }),
    enabled: userKey !== null,
    staleTime: QUERY_STALE_TIME,
    gcTime: QUERY_GC_TIME,
  })
  const pages = historyQuery.data?.pages ?? []
  const items = pages.flatMap((page) => page.items)
  const selectedItems = items.filter((item) => selectedIds.includes(item.itemId))
  const isCommonEligible = isCommonSelectionEligible(items, selectedIds, 'PRO')
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = historyQuery

  useEffect(() => {
    const sentinel = loadMoreSentinelRef.current
    if (!sentinel || !hasNextPage || isFetchingNextPage) return
    if (typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void fetchNextPage()
    }, { rootMargin: '320px' })
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [fetchNextPage, hasNextPage, isFetchingNextPage])

  useEffect(() => {
    if (!undoItems.length) return
    const timer = window.setTimeout(() => setUndoItems([]), 5000)
    return () => window.clearTimeout(timer)
  }, [undoItems])

  useEffect(() => {
    if (!showExpiredNotice) return
    const params = new URLSearchParams(searchParams.toString())
    params.delete('notice')
    router.replace(`/projects?${params.toString()}`)
  }, [router, searchParams, showExpiredNotice])

  const updateFilterUrl = (next: { platform?: ProjectPlatform | null; sort?: ProjectHistorySort; categoryId?: string | null }) => {
    const params = new URLSearchParams(searchParams.toString())
    if (next.platform !== undefined) {
      if (next.platform) params.set('platform', next.platform)
      else params.delete('platform')
    }
    if (next.sort !== undefined) params.set('sort', next.sort)
    if (next.categoryId !== undefined) {
      if (next.categoryId) params.set('categoryId', next.categoryId)
      else params.delete('categoryId')
    }
    params.set('page', '1')
    router.push(`/projects?${params.toString()}`)
  }

  const selectAll = () => setSelectedIds(selectedIds.length === items.length ? [] : selectAllGalleryItems(items))

  const hideSelected = async () => {
    if (!selectedItems.length) return
    await updateHistoryItems({
      items: selectedItems.map((item) => ({ itemType: item.itemType, itemId: item.itemId })),
      visibility: 'HIDDEN',
    })
    setUndoItems(selectedItems)
    setSelectedIds([])
    await queryClient.invalidateQueries({ queryKey: ['project-history', userKey] })
  }

  const undoHide = async () => {
    if (!undoItems.length || isUndoing) return
    setIsUndoing(true)
    try {
      await updateHistoryItems({
        items: undoItems.map((item) => ({ itemType: item.itemType, itemId: item.itemId })),
        visibility: 'VISIBLE',
      })
      setUndoItems([])
      await queryClient.invalidateQueries({ queryKey: ['project-history', userKey] })
    } finally {
      setIsUndoing(false)
    }
  }

  const createCommon = async () => {
    if (!isCommonEligible) return
    const response = await createCommonHistory({
      items: selectedItems.map((item) => ({ itemType: item.itemType, itemId: item.itemId })),
      title: null,
    })
    setSelectedIds([])
    await queryClient.invalidateQueries({ queryKey: ['project-history', userKey] })
    router.push(`/reference?commonAnalysisId=${encodeURIComponent(response.commonAnalysisId)}`)
  }

  const filterControls = (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2" aria-label="분석 기록 플랫폼 필터">
        {PLATFORM_FILTERS.map(({ value, label, Icon }) => (
          <button key={label} type="button" aria-pressed={platform === value} onClick={() => updateFilterUrl({ platform: value })} className={platform === value ? 'inline-flex h-9 items-center gap-1.5 rounded-full border border-highlight/70 bg-highlight/15 px-3 font-12-md text-highlight' : 'inline-flex h-9 items-center gap-1.5 rounded-full border border-white/10 px-3 font-12-md text-white/70 hover:border-highlight/50 hover:text-highlight'}>
            <Icon className="size-4" aria-hidden="true" />{label}
          </button>
        ))}
        <label className="ml-auto inline-flex items-center gap-2 font-13-md text-white/60">
          <span>정렬</span>
          <select aria-label="분석 기록 정렬" value={sort} onChange={(event) => updateFilterUrl({ sort: event.target.value as ProjectHistorySort })} className="h-9 rounded-lg border border-white/10 bg-white/[0.04] px-3 font-13-md text-white outline-none focus:border-highlight/60">
            <option value="NEWEST">최신순</option>
            <option value="OLDEST">오래된순</option>
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <label htmlFor="history-category-filter" className="font-13-md text-white/70">카테고리</label>
        <select id="history-category-filter" aria-label="분석 기록 카테고리" value={draftCategoryId ?? ''} onChange={(event) => setDraftCategoryId(event.target.value || null)} disabled={isCategoriesLoading} className="h-9 min-w-48 rounded-lg border border-white/10 bg-black/20 px-3 font-13-rg text-white">
          <option value="">전체 카테고리</option>
          {categories.map((category) => <option key={category.categoryId} value={category.categoryId}>{category.name}</option>)}
        </select>
        <button type="button" onClick={() => updateFilterUrl({ categoryId: draftCategoryId })} className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/15 px-3 font-12-md text-white hover:border-highlight/50">필터 적용 <ChevronDown className="size-3.5" aria-hidden /></button>
      </div>
    </div>
  )

  if (historyQuery.isPending) {
    return <div className="relative min-h-[440px]">{filterControls}{showExpiredNotice ? <div role="alert" className="mb-4 rounded-2xl border border-red-400/30 bg-red-500/10 p-4 font-14-md text-red-100">보관기간이 만료되어 삭제된 프로젝트입니다</div> : null}<AnalysisLoadingOverlay visible contentClassName="translate-y-[6vh]" label="분석 기록을 불러오는 중입니다" stageLabel="잠시만 기다려 주세요." /></div>
  }

  if (historyQuery.isError && !items.length) {
    return <div className="space-y-5">{showExpiredNotice ? <div role="alert" className="rounded-2xl border border-red-400/30 bg-red-500/10 p-4 font-14-md text-red-100">보관기간이 만료되어 삭제된 프로젝트입니다</div> : null}{filterControls}<div role="alert" className="rounded-2xl border border-red-400/30 bg-red-500/10 p-6 font-15-md text-red-100">분석 기록을 불러오지 못했습니다.</div></div>
  }

  return (
    <div className="space-y-5">
      {showExpiredNotice ? <div role="alert" className="rounded-2xl border border-red-400/30 bg-red-500/10 p-4 font-14-md text-red-100">보관기간이 만료되어 삭제된 프로젝트입니다</div> : null}
      {filterControls}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <div className="flex items-center gap-3"><button type="button" onClick={selectAll} className="inline-flex items-center gap-2 font-13-md text-white"><span className={`inline-flex size-5 items-center justify-center rounded border ${selectedIds.length === items.length && items.length ? 'border-highlight bg-highlight text-black' : 'border-white/40'}`}>{selectedIds.length === items.length && items.length ? <Check className="size-3.5" strokeWidth={3} /> : null}</span>전체 선택</button><span className="font-13-md text-white/55">{selectionCountLabel(selectedIds.length)}</span></div>
        <div className="flex items-center gap-2"><button type="button" disabled={!isCommonEligible} onClick={() => void createCommon()} className="rounded-lg border border-highlight/40 px-3 py-2 font-12-md text-highlight disabled:cursor-not-allowed disabled:opacity-35">공통 분석</button><button type="button" disabled={!selectedItems.length} onClick={() => void hideSelected()} className="rounded-lg border border-red-300/30 px-3 py-2 font-12-md text-red-100 disabled:cursor-not-allowed disabled:opacity-35">숨기기</button><button type="button" disabled={!selectedItems.length} onClick={() => setSelectedIds([])} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 font-12-md text-white/70 disabled:opacity-35"><X className="size-3.5" aria-hidden />취소</button></div>
      </div>
      {undoItems.length ? <div role="status" className="flex items-center justify-between gap-3 rounded-xl border border-highlight/30 bg-highlight/10 p-3 font-13-md text-white"><span>{undoItems.length}개 기록을 숨겼어요.</span><button type="button" disabled={isUndoing} onClick={() => void undoHide()} className="inline-flex items-center gap-1 rounded-lg border border-highlight/50 px-3 py-2 text-highlight disabled:opacity-50"><RotateCcw className="size-3.5" aria-hidden />되돌리기</button></div> : null}
      {!items.length ? <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 font-15-md text-white/60">현재 필터에 해당하는 분석 기록이 아직 없어요.</div> : <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">{items.map((item) => <ItemCard key={`${item.itemType}-${item.itemId}`} item={item} selected={selectedIds.includes(item.itemId)} onToggle={() => setSelectedIds((current) => toggleGallerySelection(current, item.itemId))} />)}</div>}
      {hasNextPage ? (
        <div ref={loadMoreSentinelRef} className="min-h-8">
          {isFetchingNextPage ? (
            <div role="status" aria-label="추가 분석 기록을 불러오는 중" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
              {Array.from({ length: 5 }, (_, index) => <div key={index} className="aspect-[9/16] animate-pulse rounded-2xl border border-white/10 bg-white/[0.06]" />)}
            </div>
          ) : null}
          <p role="status" aria-live="polite" className="sr-only">스크롤하면 추가 분석 기록을 자동으로 불러옵니다.</p>
        </div>
      ) : null}
    </div>
  )
}
