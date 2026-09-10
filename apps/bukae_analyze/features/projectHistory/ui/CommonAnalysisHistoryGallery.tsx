'use client'

import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/store/useAuthStore'
import { getHistory } from '@/lib/services/history'
import { mapHistoryPage } from '@/lib/services/mappers/historyMapper'
import type { HistoryReferenceItem } from '@/lib/types/domain/history'
import type { ReferenceIdeationSourceSelection } from '@/lib/types/domain/referenceIdeation'
import type { ProjectHistorySort, ProjectPlatform } from '@/lib/types/domain/projectHistory'
import { useReferenceCategories } from '@/features/referenceIntelligence/hooks/useReferenceIntelligence'
import { getTentativeEmbedUrl } from '@/features/referenceIntelligence/lib/embed'
import { useViewportEmbed } from '../hooks/useViewportEmbed'
import { createEmbedLoadQueue } from '../lib/embedLoadQueue'
import { isCommonSelectionEligible, toggleGallerySelection } from '../lib/gallerySelection'

export interface CommonAnalysisHistoryGalleryProps {
  selectedIds: string[]
  onSelectionChange: (selectedIds: string[], isEligible: boolean, sourceSelections?: ReferenceIdeationSourceSelection[]) => void
}

const PAGE_SIZE = 20

const PLATFORM_OPTIONS: Array<{ value: ProjectPlatform | 'ALL'; label: string }> = [
  { value: 'ALL', label: '전체 플랫폼' },
  { value: 'YOUTUBE', label: 'YouTube Shorts' },
  { value: 'INSTAGRAM', label: 'Instagram' },
  { value: 'TIKTOK', label: 'TikTok' },
]

type EmbedLoadQueue = ReturnType<typeof createEmbedLoadQueue>

function platformLabel(platform: HistoryReferenceItem['reference']['platform']): string {
  if (platform === 'YOUTUBE') return 'YouTube Shorts'
  if (platform === 'INSTAGRAM') return 'Instagram'
  return 'TikTok'
}

function EmbeddedReferencePreview({ item, loadQueue }: { item: HistoryReferenceItem; loadQueue: EmbedLoadQueue }) {
  const embedUrl = getTentativeEmbedUrl(item.reference.platform, item.reference.platformVideoId)
  const { containerRef, frame, status } = useViewportEmbed(embedUrl, loadQueue, { retainLoadedOnDesktop: true })
  const isWaiting = status === 'idle' || status === 'queued' || status === 'loading'
  const isAnimated = status === 'queued' || status === 'loading'
  const fallback = status === 'unavailable'
    ? `${platformLabel(item.reference.platform)} 미리보기 없음`
    : '미리보기를 불러오지 못했습니다.'

  return (
    <div ref={containerRef} aria-hidden="true" className="absolute inset-0 bg-black">
      {frame ? <iframe title={`${platformLabel(item.reference.platform)} 미리보기`} src={frame.url} className="pointer-events-none h-full w-full border-0" tabIndex={-1} scrolling="no" allow="encrypted-media; picture-in-picture" onLoad={frame.complete} onError={frame.fail} /> : null}
      {isWaiting ? <div data-embed-skeleton className={`absolute inset-0 bg-white/[0.08] ${isAnimated ? 'animate-pulse' : ''}`} /> : null}
      {!isWaiting && status !== 'ready' ? <div className="flex h-full items-center justify-center px-3 text-center font-12-md text-white/55">{fallback}</div> : null}
    </div>
  )
}

function StaticReferenceCard({ item, selected, loadQueue, onToggle }: { item: HistoryReferenceItem; selected: boolean; loadQueue: EmbedLoadQueue; onToggle: () => void }) {
  const title = item.reference.title.trim()

  return (
    <article className={`group relative aspect-[9/16] overflow-hidden rounded-2xl border transition-colors ${selected ? 'border-highlight bg-highlight/10' : 'border-white/10 bg-white/[0.04] hover:border-highlight/50'}`}>
      <EmbeddedReferencePreview item={item} loadQueue={loadQueue} />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/80 to-transparent p-3 pt-16">
        {title ? <p className="truncate font-14-md text-white">{title}</p> : null}
        <p className={`${title ? 'mt-1 ' : ''}font-12-md text-white/60`}>{platformLabel(item.reference.platform)}</p>
      </div>
      {selected ? <span aria-label="선택됨" className="absolute right-3 top-3 inline-flex size-6 items-center justify-center rounded-full bg-highlight text-black"><Check aria-hidden size={15} strokeWidth={3} /></span> : null}
      <button type="button" aria-label={`${title || platformLabel(item.reference.platform)} 선택`} aria-pressed={selected} onClick={onToggle} className="absolute inset-0 z-10 rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight" />
    </article>
  )
}

export function CommonAnalysisHistoryGallery({ selectedIds, onSelectionChange }: CommonAnalysisHistoryGalleryProps) {
  const [embedLoadQueue] = useState(() => createEmbedLoadQueue())
  const user = useAuthStore((state) => state.user)
  const userKey = user?.id ?? null
  const [platform, setPlatform] = useState<ProjectPlatform | null>(null)
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [sort, setSort] = useState<ProjectHistorySort>('NEWEST')
  const scrollRootRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const { categories, isLoading: isCategoriesLoading } = useReferenceCategories()
  const historyQuery = useInfiniteQuery({
    queryKey: ['project-history', userKey, platform, categoryId, sort],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => getHistory({ page: pageParam, size: PAGE_SIZE, platform: platform ?? undefined, categoryId: categoryId ?? undefined, sort }),
    getNextPageParam: (lastPage) => lastPage.hasNext ? lastPage.page + 1 : undefined,
    select: (data) => ({ ...data, pages: data.pages.map(mapHistoryPage) }),
    enabled: userKey !== null,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnMount: 'always',
  })
  const candidates = useMemo(() => (historyQuery.data?.pages ?? []).flatMap((page) => page.items).filter((item): item is HistoryReferenceItem => item.itemType === 'REFERENCE' && item.status === 'COMPLETED'), [historyQuery.data])
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = historyQuery

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || !hasNextPage || isFetchingNextPage || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void fetchNextPage()
    }, { root: scrollRootRef.current, rootMargin: '320px' })
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [fetchNextPage, hasNextPage, isFetchingNextPage])

  const resetSelectionForFilter = () => onSelectionChange([], false)
  const handleToggle = (item: HistoryReferenceItem) => {
    if (!selectedIds.includes(item.itemId) && selectedIds.length >= 2) return
    const nextIds = toggleGallerySelection(selectedIds, item.itemId)
    const sourceSelections = nextIds.flatMap((itemId) => {
      const selected = candidates.find((candidate) => candidate.itemId === itemId)
      return selected ? [{ sourceId: selected.reference.sourceId, referenceAnalysisId: selected.reference.referenceAnalysisId }] : []
    })
    onSelectionChange(nextIds, isCommonSelectionEligible(candidates, nextIds, 'PRO'), sourceSelections)
  }

  const historySkeletons = (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => <div key={index} data-history-skeleton aria-hidden="true" className="aspect-[9/16] animate-pulse rounded-2xl border border-white/10 bg-white/[0.06]" />)}
    </div>
  )

  if (historyQuery.isError) return <p role="alert" className="font-14-rg text-red-200">레퍼런스 분석 기록을 불러오지 못했습니다.</p>

  const filterControls = (
    <div className="flex flex-wrap gap-2" aria-label="레퍼런스 기록 필터">
      <label className="sr-only" htmlFor="common-history-platform">플랫폼</label>
      <select id="common-history-platform" aria-label="플랫폼" value={platform ?? 'ALL'} onChange={(event) => { setPlatform(event.target.value === 'ALL' ? null : event.target.value as ProjectPlatform); resetSelectionForFilter() }} className="h-9 rounded-lg border border-white/10 bg-[#202020] px-2 font-12-md text-white">
        {PLATFORM_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <label className="sr-only" htmlFor="common-history-category">카테고리</label>
      <select id="common-history-category" aria-label="카테고리" value={categoryId ?? 'ALL'} disabled={isCategoriesLoading} onChange={(event) => { setCategoryId(event.target.value === 'ALL' ? null : event.target.value); resetSelectionForFilter() }} className="h-9 rounded-lg border border-white/10 bg-[#202020] px-2 font-12-md text-white disabled:opacity-50">
        <option value="ALL">전체 카테고리</option>
        {categories.map((category) => <option key={category.categoryId} value={category.categoryId}>{category.name}</option>)}
      </select>
      <button type="button" aria-label="분석 기록 정렬" onClick={() => { setSort((value) => value === 'NEWEST' ? 'OLDEST' : 'NEWEST'); resetSelectionForFilter() }} className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/10 px-3 font-12-md text-white/75">
        {sort === 'NEWEST' ? '최신순' : '오래된순'}<ChevronDown aria-hidden size={14} />
      </button>
    </div>
  )

  return (
    <section className="min-h-0 flex flex-1 flex-col">
      {filterControls}
      <div ref={scrollRootRef} data-embed-scroll-root="true" className="min-h-0 flex-1 overflow-y-auto pt-4">
        {historyQuery.isPending ? <div role="status" aria-label="완료된 레퍼런스 분석을 불러오는 중">{historySkeletons}</div> : !candidates.length ? <p role="status" className="rounded-xl border border-white/10 bg-white/[0.04] p-4 font-14-rg text-white/60">현재 필터에 해당하는 완료된 레퍼런스 분석이 아직 없어요.</p> : <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">{candidates.map((item) => <StaticReferenceCard key={item.itemId} item={item} selected={selectedIds.includes(item.itemId)} loadQueue={embedLoadQueue} onToggle={() => handleToggle(item)} />)}</div>}
        {hasNextPage ? <div ref={sentinelRef} className="min-h-8">{isFetchingNextPage ? <div role="status" aria-label="추가 분석 기록을 불러오는 중">{historySkeletons}</div> : null}</div> : null}
      </div>
    </section>
  )
}
