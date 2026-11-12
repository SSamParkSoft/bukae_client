'use client'

import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, Bookmark, Eye, Heart, MessageCircle, Upload, Check, ChevronDown, EllipsisVertical, ListFilter, RotateCcw, Settings, X } from 'lucide-react'
import { useAuthStore } from '@/store/useAuthStore'
import { PageErrorState } from '@/components/errors/PageErrorState'
import { PageState } from '@/components/layout/PageState'
import { PageLoadingState } from '@/components/loading/PageLoadingState'
import { ProFeatureDialog } from '@/features/plan/ui/ProFeatureDialog'
import { referenceFailureMessage } from '@/lib/errors/referenceFailure'
import { isRetryableReadError, resolveAppError } from '@/lib/errors/appError'
import { getHistory, updateHistoryItem, updateHistoryItems } from '@/lib/services/history'
import { createReferenceIdeation } from '@/lib/services/referenceIdeation'
import { invalidateUserPlan } from '@/lib/services/planQuery'
import { PROJECT_HISTORY_PAGE_SIZE, projectHistoryQueryKey, refreshProjectHistoryAfterCreate } from '@/lib/services/historyQuery'
import { mapHistoryPage } from '@/lib/services/mappers/historyMapper'
import type { HistoryItem, HistoryReferenceItem } from '@/lib/types/domain/history'
import type { ReferenceIdeationSourceSelection } from '@/lib/types/domain/referenceIdeation'
import type { ProjectHistorySort, ProjectPlatform } from '@/lib/types/domain/projectHistory'
import type { HistoryItemType } from '@/lib/types/api/history'
import { useReferenceCategories } from '@/features/referenceIntelligence/hooks/useReferenceIntelligence'
import { getTentativeEmbedUrl } from '@/features/referenceIntelligence/lib/embed'
import { InstagramIcon, TikTokIcon, YouTubeShortsIcon } from '@/components/platform/PlatformIcons'
import { formatSourceCollectionTime, formatSourceMetric } from '../lib/sourceMetadata'
import type { ReferenceSourceMetadataSummary } from '@/lib/types/domain/referenceIntelligence'
import { useViewportEmbed } from '../hooks/useViewportEmbed'
import { createEmbedLoadQueue } from '../lib/embedLoadQueue'
import { isCommonSelectionEligible, mapReferenceIdeationSources, selectionCountLabel, toggleGallerySelection } from '../lib/gallerySelection'
import { ProjectHistoryActionModal, type ProjectHistoryAction } from './ProjectHistoryActionModal'
import { CategorySettingsModal } from './CategorySettingsModal'

type EmbedLoadQueue = ReturnType<typeof createEmbedLoadQueue>

const QUERY_STALE_TIME = 5 * 60 * 1000
const QUERY_GC_TIME = 10 * 60 * 1000
const HISTORY_POLL_INTERVAL_MS = 2500
const HISTORY_IN_PROGRESS_STATUSES = new Set([
  'QUEUED',
  'METADATA_PENDING',
  'ANALYZING',
  'PERSISTING',
])

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `reference-ideation-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

const PLATFORM_FILTERS: Array<{ value: ProjectPlatform | null; label: string; Icon: typeof ListFilter | typeof InstagramIcon | typeof TikTokIcon | typeof YouTubeShortsIcon }> = [
  { value: null, label: '전체', Icon: ListFilter },
  { value: 'YOUTUBE', label: 'YouTube Shorts', Icon: YouTubeShortsIcon },
  { value: 'INSTAGRAM', label: 'Instagram', Icon: InstagramIcon },
  { value: 'TIKTOK', label: 'TikTok', Icon: TikTokIcon },
]

type OpenFilter = 'type' | 'category' | 'platform' | null

const TYPE_FILTERS: Array<{ value: Extract<HistoryItemType, 'REFERENCE' | 'COMMON'> | null; label: string }> = [
  { value: null, label: '전체' },
  { value: 'COMMON', label: '기획 인사이트' },
  { value: 'REFERENCE', label: '레퍼런스 분석' },
]

function parsePlatform(value: string | null): ProjectPlatform | null {
  return value === 'INSTAGRAM' || value === 'YOUTUBE' || value === 'TIKTOK' ? value : null
}

function parseSort(value: string | null): ProjectHistorySort {
  return value === 'OLDEST' ? 'OLDEST' : 'NEWEST'
}

function parseItemType(value: string | null): Extract<HistoryItemType, 'REFERENCE' | 'COMMON'> | null {
  return value === 'REFERENCE' || value === 'COMMON' ? value : null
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

function itemPlatformLabel(item: HistoryItem): string {
  if (item.itemType !== 'COMMON') return platformLabel(itemPlatform(item))
  const labels = [...new Set(item.common.platforms)].map(platformLabel)
  return labels.join(' · ') || platformLabel(null)
}

function itemTitle(item: HistoryItem): string {
  if (item.itemType === 'PROJECT') return item.title
  if (item.itemType === 'REFERENCE') return item.reference.title ?? ''
  return item.common.title?.trim() || '기획 인사이트'
}

function referenceFailureLabel(item: HistoryReferenceItem): string | null {
  if (!item.reference.failure) return null
  return referenceFailureMessage(item.reference.failure)
}

function ReferenceEmbedBackground({
  title,
  platform,
  platformVideoId,
  loadQueue,
  fallback,
}: {
  title: string
  platform: HistoryReferenceItem['reference']['platform']
  platformVideoId: string
  loadQueue: EmbedLoadQueue
  fallback?: ReactNode
}) {
  const embedUrl = getTentativeEmbedUrl(platform, platformVideoId)
  const { containerRef, frame } = useViewportEmbed(embedUrl, loadQueue, { retainLoadedOnDesktop: true })

  return (
    <div ref={containerRef} className="absolute inset-0 bg-black">
      {frame && frame.url === embedUrl ? (
        <iframe
          title={`${title} 공식 플레이어`}
          src={frame.url}
          className="pointer-events-none h-full w-full border-0"
          tabIndex={-1}
          scrolling="no"
          allow="encrypted-media; picture-in-picture"
          onLoad={frame.complete}
          onError={frame.fail}
        />
      ) : fallback ?? <div className="flex h-full items-center justify-center px-2 text-center text-[10px] font-normal text-white/45">불러오는 중</div>}
    </div>
  )
}

function CommonPreviewPlaceholder() {
  return (
    <div className="h-full min-h-0 bg-gradient-to-br from-highlight/20 via-white/[0.06] to-black/30">
      <div className="flex h-full items-center justify-center px-2 text-center text-[10px] font-normal text-white/45">불러오는 중</div>
    </div>
  )
}

function statusPresentation(item: HistoryItem): { label: string; textClassName: string; dotClassName: string } {
  if (item.status === 'COMPLETED') return { label: '완료', textClassName: 'text-emerald-100', dotClassName: 'bg-emerald-400' }
  if (item.status === 'FAILED') return { label: '실패', textClassName: 'text-red-100', dotClassName: 'bg-red-400' }
  if (item.status === 'EXPIRED') return { label: '만료', textClassName: 'text-slate-100', dotClassName: 'bg-slate-400' }
  return { label: '진행 중', textClassName: 'text-amber-100', dotClassName: 'bg-amber-300' }
}

function SourceMetadataOverlay({ metadata }: { metadata: ReferenceSourceMetadataSummary | null | undefined }) {
  const metrics = [
    { label: '좋아요', value: metadata?.likeCount, Icon: Heart },
    { label: '댓글', value: metadata?.commentCount, Icon: MessageCircle },
    { label: '공유', value: metadata?.shareCount, Icon: Upload },
    { label: '저장', value: metadata?.saveCount, Icon: Bookmark },
  ].filter(({ value }) => value != null)
  const collectedAt = formatSourceCollectionTime(metadata?.collectedAt)
  return (
    <div data-source-metadata className="relative z-[1] mx-3 mt-14 flex min-h-0 min-w-0 flex-1 flex-col opacity-0 transition-opacity motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100 group-focus-within:opacity-100 sm:mx-5">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-y-auto [justify-content:safe_center] sm:gap-3">
      {metadata?.viewCount != null ? <div><span className="flex items-center gap-1.5 text-xs text-white/70"><Eye className="size-3.5" aria-hidden />조회수</span><strong className="mt-1 block text-[clamp(24px,2.4vw,33px)] leading-tight font-bold text-white tabular-nums">{formatSourceMetric(metadata.viewCount)}</strong></div> : null}
      {metrics.length ? <dl className="grid grid-cols-2 gap-x-3 gap-y-2">{metrics.map(({ label, value, Icon }) => <div key={label} className="min-w-0"><dt className="flex items-center gap-1 text-[11px] text-white/65"><Icon className="size-3.5 shrink-0" aria-hidden />{label}</dt><dd className="ml-[18px] mt-0.5 text-sm font-semibold text-white tabular-nums">{formatSourceMetric(value!)}</dd></div>)}</dl> : null}
      {collectedAt ? <time dateTime={metadata?.collectedAt ?? undefined} className="text-[10px] leading-tight text-white/50">{collectedAt}</time> : null}
      </div>
      <span className="mt-3 flex shrink-0 items-center justify-between border-t border-white/15 pt-2 text-xs font-semibold text-highlight">분석 보기 <ArrowRight className="size-3.5" aria-hidden /></span>
    </div>
  )
}

function ItemCard({ item, selected, selectionMode, loadQueue, onToggle, onEditRequested, onRenameRequested, onDeleteRequested }: { item: HistoryItem; selected: boolean; selectionMode: boolean; loadQueue: EmbedLoadQueue; onToggle: () => void; onEditRequested: (item: HistoryItem, returnFocusRef: RefObject<HTMLElement | null>) => void; onRenameRequested: (item: HistoryItem, returnFocusRef: RefObject<HTMLElement | null>) => void; onDeleteRequested: (item: HistoryItem, returnFocusRef: RefObject<HTMLElement | null>) => void }) {
  const platform = itemPlatformLabel(item)
  const title = itemTitle(item)
  const duration = item.itemType === 'PROJECT' ? formatDuration(item.durationSeconds) : null
  const status = statusPresentation(item)
  const commonGridColumns = item.itemType === 'COMMON' && (item.common.sourceIds.length === 3 || item.common.sourceIds.length === 5)
    ? 'grid-cols-3'
    : 'grid-cols-2'

  const cardContent = (
    <>
        <div className="absolute inset-0">
        {item.itemType === 'REFERENCE' ? (
          <ReferenceEmbedBackground
            title={title}
            platform={item.reference.platform}
            platformVideoId={item.reference.platformVideoId}
            loadQueue={loadQueue}
          />
        ) : item.itemType === 'COMMON' && item.common.sourceIds.length > 0 ? (
          <div className={`grid h-full ${commonGridColumns} gap-0.5 bg-black/30`}>
            {item.common.sourceIds.map((sourceId) => {
              const selectedReference = item.common.selectedReferences?.find((reference) => reference.sourceId === sourceId)
              const fallback = <CommonPreviewPlaceholder />
              return (
                <div key={sourceId} className="relative min-h-0">
                  {selectedReference?.platformVideoId ? (
                    <ReferenceEmbedBackground loadQueue={loadQueue} title={`${platformLabel(selectedReference.platform)} 기획 인사이트`} platform={selectedReference.platform} platformVideoId={selectedReference.platformVideoId} fallback={fallback} />
                  ) : fallback}
                </div>
              )
            })}
          </div>
        ) : (
          <div className="flex h-full items-center justify-center px-3 text-center font-13-md text-white/45">
            <span>썸네일 없음</span>
          </div>
        )}
        </div>
        {!selectionMode && item.itemType === 'REFERENCE' ? <>
          <span aria-hidden className="pointer-events-none absolute inset-0 bg-black/70 opacity-0 transition-opacity motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100 group-focus-within:opacity-100" />
          <SourceMetadataOverlay metadata={item.reference.sourceMetadata} />
        </> : <div className="flex-1" />}
        <div className={`${item.itemType === 'REFERENCE' ? 'relative z-[1] mt-auto shrink-0 pt-4' : 'absolute inset-x-0 bottom-0 pt-16'} space-y-2 bg-gradient-to-t from-black/95 via-black/80 to-transparent p-3`}>
          <div className="flex items-center justify-between gap-2 font-12-md text-white/70">
            <span>{platform}</span>
            <span className="shrink-0 whitespace-nowrap">{item.occurredAt ? formatDate(item.occurredAt) : '날짜 없음'}</span>
          </div>
          {title ? <h3 className="line-clamp-2 font-15-bd leading-5 text-white">{title}</h3> : null}
          {duration ? <span className="font-12-rg text-white/60">{duration}</span> : null}
          {item.itemType === 'PROJECT' && item.benchmarkUrl ? <p className="truncate font-11-rg text-white/55">{item.benchmarkUrl}</p> : null}
          {item.itemType === 'PROJECT' ? <p className="line-clamp-2 font-12-rg text-white/65">{item.mainText ?? '메인 텍스트 없음'}</p> : null}
          {item.itemType === 'PROJECT' && item.memo ? <p className="line-clamp-2 font-12-rg text-white/65">{item.memo}</p> : null}
          {item.itemType === 'REFERENCE' && item.reference.memo ? <p className="line-clamp-2 font-12-rg text-white/65">{item.reference.memo}</p> : null}
          {item.itemType === 'COMMON' && item.common.memo ? <p className="line-clamp-2 font-12-rg text-white/65">{item.common.memo}</p> : null}
          {item.itemType === 'REFERENCE' && referenceFailureLabel(item) ? <p role="status" className="font-14-rg text-red-200">{referenceFailureLabel(item)}</p> : null}
          {item.itemType === 'PROJECT' ? <span className={`font-11-rg ${formatExpiration(item.expiresAt, item.remainingDays) && item.remainingDays !== null && item.remainingDays <= 7 ? 'text-red-300 justify-self-end' : 'text-white/55'}`}>{formatExpiration(item.expiresAt, item.remainingDays) ?? (item.retentionStatus === 'LEGACY_EXEMPT' ? '보관기간 적용 제외' : '')}</span> : null}
        </div>
        <span role="status" aria-label={`상태: ${status.label}`} className={`absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1.5 font-12-md shadow-sm backdrop-blur-sm ${status.textClassName}`}>
          <span aria-hidden className={`size-2 rounded-full ${status.dotClassName}`} />
          {status.label}
        </span>
        {selectionMode || item.itemType !== 'REFERENCE' ? <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition-opacity [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100 group-focus-within:opacity-100">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/65 px-3 py-2 font-12-md text-white">{selectionMode ? (selected ? '선택 해제' : '선택') : '열어보기'} {!selectionMode ? <ArrowRight className="size-3.5" aria-hidden /> : null}</span>
        </span> : null}
    </>
  )

  return (
    <article className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] transition-colors hover:border-highlight/50 focus-within:border-highlight/70">
      <Link
        href={item.href}
        onClick={selectionMode ? (event) => {
          event.preventDefault()
          onToggle()
        } : undefined}
        className={`relative flex w-full min-w-0 aspect-[9/16] ${item.itemType === 'REFERENCE' ? 'min-h-[330px]' : 'min-h-[250px]'} flex-col bg-gradient-to-br from-highlight/20 via-white/[0.06] to-black/30`}
      >
        {cardContent}
      </Link>
      {selectionMode ? (
        <label className="absolute left-3 top-3 z-10 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-black/60 px-2 py-1.5 font-11-md text-white backdrop-blur-sm" onClick={(event) => event.stopPropagation()}>
          <input type="checkbox" checked={selected} onChange={onToggle} aria-label={`${title} 선택`} className="sr-only" />
          <span aria-hidden className={`inline-flex size-4 items-center justify-center rounded border ${selected ? 'border-highlight bg-highlight text-black' : 'border-white/60 bg-black/20'}`}>
            {selected ? <Check className="size-3" strokeWidth={3} /> : null}
          </span>
          <span className="sr-only">{selected ? '선택됨' : '선택 안 됨'}</span>
        </label>
      ) : null}
      <CardMenu item={item} onEditRequested={onEditRequested} onRenameRequested={onRenameRequested} onDeleteRequested={onDeleteRequested} />
    </article>
  )
}

function CardMenu({ item, onEditRequested, onRenameRequested, onDeleteRequested }: { item: HistoryItem; onEditRequested: (item: HistoryItem, returnFocusRef: RefObject<HTMLElement | null>) => void; onRenameRequested: (item: HistoryItem, returnFocusRef: RefObject<HTMLElement | null>) => void; onDeleteRequested: (item: HistoryItem, returnFocusRef: RefObject<HTMLElement | null>) => void }) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const shouldReduceMotion = useReducedMotion() === true
  const transition = { duration: shouldReduceMotion ? 0 : 0.16, ease: 'easeOut' as const }

  return (
    <div className="absolute right-3 top-3 z-10">
      <button ref={triggerRef} type="button" aria-label={`${itemTitle(item)} 메뉴`} aria-haspopup="menu" aria-expanded={open} onClick={(event) => { event.preventDefault(); event.stopPropagation(); setOpen((value) => !value) }} className="inline-flex size-11 touch-manipulation items-center justify-center rounded-lg bg-black/60 text-white backdrop-blur-sm hover:bg-black/80 sm:size-8">
        <EllipsisVertical className="size-4" aria-hidden />
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div key="project-history-card-menu" role="menu" initial={{ opacity: 0, y: -4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, scale: 0.98 }} transition={transition} className="absolute right-0 top-full mt-2 min-w-40 rounded-xl border border-white/15 bg-[#202020] p-1 shadow-xl">
            <button type="button" role="menuitem" onClick={() => { setOpen(false); onEditRequested(item, triggerRef) }} className="block w-full rounded-lg px-3 py-2 text-left font-12-md text-white hover:bg-white/10">메모·카테고리 편집</button>
            <button type="button" role="menuitem" onClick={() => { setOpen(false); onRenameRequested(item, triggerRef) }} className="block w-full rounded-lg px-3 py-2 text-left font-12-md text-white hover:bg-white/10">이름 변경</button>
            <button type="button" role="menuitem" onClick={() => { setOpen(false); onDeleteRequested(item, triggerRef) }} className="block w-full rounded-lg px-3 py-2 text-left font-12-md text-red-100 hover:bg-red-400/10">삭제</button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

export function ProjectHistoryList() {
  const [embedLoadQueue] = useState(() => createEmbedLoadQueue())
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const user = useAuthStore((state) => state.user)
  const userKey = user?.id ?? null
  const platform = parsePlatform(searchParams.get('platform'))
  const sort = parseSort(searchParams.get('sort'))
  const categoryId = isUuid(searchParams.get('categoryId')) ? searchParams.get('categoryId') : null
  const itemType = parseItemType(searchParams.get('itemType'))
  const [openFilter, setOpenFilter] = useState<OpenFilter>(null)
  const [draftPlatform, setDraftPlatform] = useState<ProjectPlatform | null>(platform)
  const [draftCategoryId, setDraftCategoryId] = useState(categoryId)
  const [draftItemType, setDraftItemType] = useState(itemType)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [undoItems, setUndoItems] = useState<HistoryItem[]>([])
  const [isUndoing, setIsUndoing] = useState(false)
  const [isSelectionMode, setIsSelectionMode] = useState(false)
  const [isCreatingCommon, setIsCreatingCommon] = useState(false)
  const [commonPlanError, setCommonPlanError] = useState<'beta_trial_exhausted' | 'pro_subscription_required' | null>(null)
  const [selectionNotice, setSelectionNotice] = useState<string | null>(null)
  const [action, setAction] = useState<ProjectHistoryAction | null>(null)
  const [isSortOpen, setIsSortOpen] = useState(false)
  const [isCategorySettingsOpen, setIsCategorySettingsOpen] = useState(false)
  const showExpiredNotice = searchParams.get('notice') === 'project-expired'
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null)
  const sortMenuRef = useRef<HTMLDivElement | null>(null)
  const categorySettingsTriggerRef = useRef<HTMLButtonElement>(null)
  const batchDeleteTriggerRef = useRef<HTMLButtonElement>(null)
  const commonTriggerRef = useRef<HTMLButtonElement>(null)
  const commonSelectionRef = useRef<{ signature: string; idempotencyKey: string | null }>({ signature: '', idempotencyKey: null })
  const isCreatingCommonRef = useRef(false)
  const { categories, isLoading: isCategoriesLoading, error: categoriesError, createCategory, renameCategory, deleteCategory } = useReferenceCategories()
  const shouldReduceMotion = useReducedMotion() === true
  const historyQuery = useInfiniteQuery({
    queryKey: projectHistoryQueryKey(userKey, { itemType, platform, categoryId, sort }),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => getHistory({ page: pageParam, size: PROJECT_HISTORY_PAGE_SIZE, itemType: itemType ?? undefined, platform: platform ?? undefined, categoryId: categoryId ?? undefined, sort }),
    getNextPageParam: (lastPage) => lastPage.hasNext ? lastPage.page + 1 : undefined,
    select: (data) => ({ ...data, pages: data.pages.map(mapHistoryPage) }),
    enabled: userKey !== null,
    staleTime: QUERY_STALE_TIME,
    gcTime: QUERY_GC_TIME,
    refetchOnMount: 'always',
    refetchInterval: (query) => {
      const pages = query.state.data?.pages ?? []
      const hasInProgressItem = pages.some((page) => page.items.some((item) => HISTORY_IN_PROGRESS_STATUSES.has(item.status)))
      return hasInProgressItem ? HISTORY_POLL_INTERVAL_MS : false
    },
  })
  const pages = historyQuery.data?.pages ?? []
  const items = pages.flatMap((page) => page.items)
  const selectedItems = selectedIds.flatMap((itemId) => {
    const item = items.find((candidate) => candidate.itemId === itemId)
    return item ? [item] : []
  })
  const isCommonEligible = isCommonSelectionEligible(items, selectedIds, 'PRO')
  const isFilterDirty = draftItemType !== itemType || draftPlatform !== platform || draftCategoryId !== categoryId
  const { fetchNextPage, hasNextPage, isFetching, isFetchingNextPage } = historyQuery

  useEffect(() => {
    const sentinel = loadMoreSentinelRef.current
    if (!sentinel || !hasNextPage || isFetching) return
    if (typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void fetchNextPage({ cancelRefetch: false })
    }, { rootMargin: '320px' })
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [fetchNextPage, hasNextPage, isFetching])

  useEffect(() => {
    if (!undoItems.length) return
    const timer = window.setTimeout(() => setUndoItems([]), 5000)
    return () => window.clearTimeout(timer)
  }, [undoItems])

  useEffect(() => {
    if (!showExpiredNotice && !searchParams.has('page')) return
    const params = new URLSearchParams(searchParams.toString())
    params.delete('notice')
    params.delete('page')
    router.replace(`/projects?${params.toString()}`)
  }, [router, searchParams, showExpiredNotice])

  useEffect(() => {
    if (!selectionNotice) return
    const timer = window.setTimeout(() => setSelectionNotice(null), 3000)
    return () => window.clearTimeout(timer)
  }, [selectionNotice])

  useEffect(() => {
    if (!isSortOpen) return
    const handlePointerDown = (event: PointerEvent) => {
      if (!sortMenuRef.current?.contains(event.target as Node)) setIsSortOpen(false)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsSortOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isSortOpen])

  const updateFilterUrl = (next: { itemType?: Extract<HistoryItemType, 'REFERENCE' | 'COMMON'> | null; platform?: ProjectPlatform | null; sort?: ProjectHistorySort; categoryId?: string | null }) => {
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
    if (next.itemType !== undefined) {
      if (next.itemType) params.set('itemType', next.itemType)
      else params.delete('itemType')
    }
    params.delete('page')
    router.push(`/projects?${params.toString()}`)
  }

  const toggleItemSelection = (item: HistoryItem) => {
    if (item.status !== 'COMPLETED' && item.status !== 'FAILED') {
      setSelectionNotice('완료되거나 실패한 분석만 선택할 수 있어요')
      return
    }
    const nextIds = toggleGallerySelection(selectedIds, item.itemId)
    setSelectedIds(nextIds)
    const nextSources = mapReferenceIdeationSources(items, nextIds)
    const nextSignature = nextSources.map(({ sourceId, referenceAnalysisId }) => `${sourceId}:${referenceAnalysisId}`).join('|')
    if (commonSelectionRef.current.signature !== nextSignature) {
      commonSelectionRef.current = { signature: nextSignature, idempotencyKey: null }
    }
  }

  const openRename = (item: HistoryItem, returnFocusRef: RefObject<HTMLElement | null>) => {
    setAction({ type: 'rename', item, returnFocusRef })
  }

  const openEdit = (item: HistoryItem, returnFocusRef: RefObject<HTMLElement | null>) => {
    setAction({ type: 'edit', item, returnFocusRef })
  }

  const editHistoryItem = async (item: HistoryItem, memo: string, categoryIds: string[]) => {
    await updateHistoryItem(item.itemType, item.itemId, { memo, categoryIds })
    await queryClient.invalidateQueries({ queryKey: ['project-history', userKey] })
  }

  const openDelete = (item: HistoryItem, returnFocusRef: RefObject<HTMLElement | null>) => {
    setAction({ type: 'delete', items: [item], returnFocusRef })
  }

  const renameHistoryItem = async (item: HistoryItem, nextTitle: string) => {
    await updateHistoryItem(item.itemType, item.itemId, { title: nextTitle })
    await queryClient.invalidateQueries({ queryKey: ['project-history', userKey] })
  }

  const deleteHistoryItems = async (itemsToDelete: HistoryItem[]) => {
    const isSelectionDelete = isSelectionMode && itemsToDelete.every((item) => selectedIds.includes(item.itemId))
    if (isSelectionDelete) {
      await updateHistoryItems({
        items: itemsToDelete.map((item) => ({ itemType: item.itemType, itemId: item.itemId })),
        visibility: 'HIDDEN',
      })
    } else {
      const item = itemsToDelete[0]
      if (!item) return
      await updateHistoryItem(item.itemType, item.itemId, { visibility: 'HIDDEN' })
    }
    setUndoItems(itemsToDelete)
    if (isSelectionDelete) {
      setSelectedIds([])
      setIsSelectionMode(false)
    }
    await queryClient.invalidateQueries({ queryKey: ['project-history', userKey] })
  }

  const openBatchDelete = () => {
    if (!selectedItems.length) return
    setAction({ type: 'delete', items: selectedItems, returnFocusRef: batchDeleteTriggerRef })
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
    if (!isCommonEligible || isCreatingCommon || isCreatingCommonRef.current) return
    const sources: ReferenceIdeationSourceSelection[] = mapReferenceIdeationSources(items, selectedIds)
    if (sources.length !== 2) return
    isCreatingCommonRef.current = true
    setIsCreatingCommon(true)
    setSelectionNotice(null)
    try {
      if (!commonSelectionRef.current.idempotencyKey) {
        commonSelectionRef.current.idempotencyKey = createIdempotencyKey()
      }
      const response = await createReferenceIdeation({ sources }, commonSelectionRef.current.idempotencyKey ?? undefined)
      void invalidateUserPlan(queryClient)
      void refreshProjectHistoryAfterCreate(queryClient, userKey)
      setSelectedIds([])
      setIsSelectionMode(false)
      router.push(`/reference?referenceIdeationId=${encodeURIComponent(response.referenceIdeationId)}`)
    } catch (error) {
      const kind = resolveAppError(error).kind
      if (kind === 'beta_trial_exhausted' || kind === 'pro_subscription_required') {
        setSelectionNotice(null)
        setCommonPlanError(kind)
      } else {
        setSelectionNotice('기획 인사이트를 시작하지 못했어요. 다시 시도해주세요')
      }
    } finally {
      isCreatingCommonRef.current = false
      setIsCreatingCommon(false)
    }
  }

  const selectedCategoryNames = categories.filter((category) => category.categoryId === draftCategoryId).map((category) => category.name)
  const categoryTriggerLabel = selectedCategoryNames[0] ?? '전체'
  const platformTriggerLabel = PLATFORM_FILTERS.find(({ value }) => value === draftPlatform)?.label ?? '전체'
  const toggleFilter = (nextFilter: Exclude<OpenFilter, null>) => {
    if (openFilter === nextFilter) {
      setOpenFilter(null)
      return
    }
    if (openFilter === null) {
      setDraftPlatform(platform)
      setDraftCategoryId(categoryId)
      setDraftItemType(itemType)
    }
    setOpenFilter(nextFilter)
  }

  const filterControls = (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between" aria-label="분석 기록 필터">
      <div className="flex w-full min-w-0 flex-nowrap items-start gap-1 sm:w-auto sm:gap-2">
        <div className="relative min-w-0 flex-auto sm:flex-initial">
          <button type="button" aria-label="유형" aria-haspopup="listbox" aria-expanded={openFilter === 'type'} onClick={() => toggleFilter('type')} className="inline-flex h-9 w-full min-w-0 items-center gap-1 rounded-full border border-white/10 px-1 font-12-rg text-white/75 hover:border-highlight/50 hover:text-highlight sm:gap-1.5 sm:px-3 sm:font-14-rg"><span className="shrink-0 whitespace-nowrap">유형</span><span className="w-0 min-w-0 flex-auto truncate text-white/50 sm:w-auto sm:flex-initial">{TYPE_FILTERS.find(({ value }) => value === draftItemType)?.label}</span><ChevronDown className="size-3 shrink-0 sm:size-3.5" aria-hidden /></button>
          {openFilter === 'type' ? <div className="absolute left-0 top-11 z-30 min-w-52 rounded-xl border border-white/15 bg-[#202020] p-2 shadow-xl" role="listbox" aria-label="유형 목록">{TYPE_FILTERS.map((option) => <button key={option.label} type="button" role="option" aria-selected={draftItemType === option.value} onClick={() => setDraftItemType(option.value)} className="block w-full rounded-lg px-2 py-2 text-left font-14-rg text-white hover:bg-white/10">{option.label}</button>)}{isFilterDirty ? <button type="button" onClick={() => { updateFilterUrl({ itemType: draftItemType, platform: draftPlatform, categoryId: draftCategoryId }); setOpenFilter(null) }} className="mt-2 w-full rounded-lg border border-highlight/50 px-3 py-2 font-12-md text-highlight">확인</button> : null}</div> : null}
        </div>
        <div className="relative min-w-0 flex-auto sm:flex-initial">
          <button type="button" aria-label="카테고리" aria-haspopup="listbox" aria-expanded={openFilter === 'category'} onClick={() => toggleFilter('category')} className="inline-flex h-9 w-full min-w-0 items-center gap-1 rounded-full border border-white/10 px-1 font-12-rg text-white/75 hover:border-highlight/50 hover:text-highlight sm:gap-1.5 sm:px-3 sm:font-14-rg">
            <span className="shrink-0 whitespace-nowrap">카테고리</span><span className="w-0 min-w-0 flex-auto truncate text-white/50 sm:w-auto sm:max-w-32 sm:flex-initial">{categoryTriggerLabel}</span><ChevronDown className="size-3 shrink-0 sm:size-3.5" aria-hidden />
          </button>
          {openFilter === 'category' ? (
            <div className="absolute left-1/2 top-11 z-30 min-w-56 -translate-x-1/2 rounded-xl border border-white/15 bg-[#202020] p-2 shadow-xl sm:left-0 sm:translate-x-0" role="listbox" aria-label="카테고리 목록">
              {isCategoriesLoading ? <p role="status" className="px-2 py-2 font-13-rg text-white/60">카테고리 불러오는 중</p> : null}
              {!isCategoriesLoading && categoriesError ? <p role="alert" className="px-2 py-2 font-13-rg text-red-200">카테고리를 불러오지 못했습니다.</p> : null}
              {!isCategoriesLoading && !categoriesError && categories.length === 0 ? <p role="status" className="px-2 py-2 font-13-rg text-white/60">등록된 카테고리가 없습니다</p> : null}
              {!isCategoriesLoading && !categoriesError ? (
                <>
                  <button type="button" role="option" aria-selected={draftCategoryId === null} onClick={() => setDraftCategoryId(null)} className="block w-full rounded-lg px-2 py-2 text-left font-16-md text-white hover:bg-white/10">전체</button>
                  {categories.map((category) => <button key={category.categoryId} type="button" role="option" aria-selected={draftCategoryId === category.categoryId} onClick={() => setDraftCategoryId(category.categoryId)} className="block w-full rounded-lg px-2 py-2 text-left font-14-rg text-white hover:bg-white/10">{category.name}</button>)}
                </>
              ) : null}
              {isFilterDirty ? <button type="button" onClick={() => { updateFilterUrl({ itemType: draftItemType, platform: draftPlatform, categoryId: draftCategoryId }); setOpenFilter(null) }} className="mt-2 w-full rounded-lg border border-highlight/50 px-3 py-2 font-12-md text-highlight">확인</button> : null}
              <button ref={categorySettingsTriggerRef} type="button" aria-label="카테고리 설정" onClick={() => setIsCategorySettingsOpen(true)} className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 font-12-md text-white/75 hover:border-highlight/50"><Settings className="size-3.5" aria-hidden />카테고리 설정</button>
            </div>
          ) : null}
        </div>
        <div className="relative min-w-0 flex-auto sm:flex-initial">
          <button type="button" aria-label="플랫폼" aria-haspopup="listbox" aria-expanded={openFilter === 'platform'} onClick={() => toggleFilter('platform')} className="inline-flex h-9 w-full min-w-0 items-center gap-1 rounded-full border border-white/10 px-1 font-12-rg text-white/75 hover:border-highlight/50 hover:text-highlight sm:gap-1.5 sm:px-3 sm:font-14-rg">
            <span className="shrink-0 whitespace-nowrap">플랫폼</span><span className="w-0 min-w-0 flex-auto truncate text-white/50 sm:w-auto sm:flex-initial">{platformTriggerLabel}</span><ChevronDown className="size-3 shrink-0 sm:size-3.5" aria-hidden />
          </button>
          {openFilter === 'platform' ? (
            <div className="absolute right-0 top-11 z-30 min-w-48 rounded-xl border border-white/15 bg-[#202020] p-2 shadow-xl sm:left-0 sm:right-auto" role="listbox" aria-label="플랫폼 목록">
              {PLATFORM_FILTERS.map(({ value, label, Icon }) => <button key={label} type="button" role="option" aria-selected={draftPlatform === value} onClick={() => setDraftPlatform(value)} className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left ${value === null ? 'font-16-md' : 'font-14-rg'} text-white hover:bg-white/10`}><Icon className="size-4" aria-hidden="true" />{label}</button>)}
              {isFilterDirty ? <button type="button" onClick={() => { updateFilterUrl({ itemType: draftItemType, platform: draftPlatform, categoryId: draftCategoryId }); setOpenFilter(null) }} className="mt-2 w-full rounded-lg border border-highlight/50 px-3 py-2 font-12-md text-highlight">확인</button> : null}
            </div>
          ) : null}
        </div>
      </div>
      <div className="flex w-full items-center justify-end gap-4 sm:ml-auto sm:w-auto">
        {!isSelectionMode ? <button type="button" onClick={() => { setSelectedIds([]); setIsSelectionMode(true) }} className="inline-flex h-9 items-center rounded-lg border border-white/15 px-3 font-14-rg text-white hover:border-highlight/50">선택</button> : null}
        <div ref={sortMenuRef} className="relative">
          <button type="button" aria-label="분석 기록 정렬" aria-haspopup="listbox" aria-expanded={isSortOpen} onClick={() => setIsSortOpen((open) => !open)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 font-14-rg text-white outline-none focus:border-highlight/60">
            <span>{sort === 'OLDEST' ? '오래된순' : '최신순'}</span><ChevronDown className="size-3.5" aria-hidden />
          </button>
          <AnimatePresence initial={false}>
            {isSortOpen ? (
              <motion.div key="history-sort-menu" role="listbox" aria-label="분석 기록 정렬 옵션" initial={{ opacity: 0, y: -4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, scale: 0.98 }} transition={{ duration: shouldReduceMotion ? 0 : 0.16, ease: 'easeOut' }} className="absolute right-0 top-11 z-30 min-w-32 rounded-xl border border-white/15 bg-[#202020] p-1 shadow-xl">
                {([{ value: 'NEWEST', label: '최신순' }, { value: 'OLDEST', label: '오래된순' }] as const).map((option) => <button key={option.value} type="button" role="option" aria-selected={sort === option.value} onClick={() => { updateFilterUrl({ sort: option.value }); setIsSortOpen(false) }} className="block w-full rounded-lg px-3 py-2 text-left font-14-rg text-white hover:bg-white/10">{option.label}</button>)}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )

  if (historyQuery.isPending) {
    return <div>{filterControls}{showExpiredNotice ? <div role="alert" className="mb-4 rounded-2xl border border-red-400/30 bg-red-500/10 p-4 font-14-md text-red-100">보관기간이 만료되어 삭제된 프로젝트입니다</div> : null}<PageLoadingState label="분석 기록을 불러오는 중입니다" stageLabel="잠시만 기다려 주세요." /></div>
  }

  if (historyQuery.isError && !items.length) {
    return <div className="space-y-5">{showExpiredNotice ? <div role="alert" className="rounded-2xl border border-red-400/30 bg-red-500/10 p-4 font-14-md text-red-100">보관기간이 만료되어 삭제된 프로젝트입니다</div> : null}{filterControls}<PageState><PageErrorState title="분석 기록을 가져오지 못했어요" description="잠시 후 다시 확인해 주세요." actions={[...(isRetryableReadError(historyQuery.error) ? [{ label: '다시 시도', onClick: () => { void historyQuery.refetch() } }] : []), { label: '홈으로', href: '/', variant: 'secondary' as const }]} /></PageState></div>
  }

  return (
    <div className="space-y-5">
      {showExpiredNotice ? <div role="alert" className="rounded-2xl border border-red-400/30 bg-red-500/10 p-4 font-14-md text-red-100">보관기간이 만료되어 삭제된 프로젝트입니다</div> : null}
      {filterControls}
      {historyQuery.isError ? <div role="alert" className="flex flex-wrap items-center gap-3 font-14-rg text-white/70"><span>최신 상태를 확인하지 못했어요.</span>{isRetryableReadError(historyQuery.error) ? <button type="button" onClick={() => { void historyQuery.refetch() }} className="text-highlight underline">다시 시도</button> : null}</div> : null}
      {!items.length ? <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 font-15-md text-white/60">현재 필터에 해당하는 분석 기록이 아직 없어요.</div> : <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">{items.map((item) => <ItemCard key={`${item.itemType}-${item.itemId}`} loadQueue={embedLoadQueue} item={item} selected={selectedIds.includes(item.itemId)} selectionMode={isSelectionMode} onToggle={() => toggleItemSelection(item)} onEditRequested={openEdit} onRenameRequested={openRename} onDeleteRequested={openDelete} />)}</div>}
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
      {selectionNotice ? <div role="status" aria-live="polite" className="fixed inset-x-4 bottom-24 z-40 mx-auto max-w-md rounded-xl border border-white/15 bg-[#202020] px-4 py-3 text-center font-13-md text-white shadow-xl">{selectionNotice}</div> : null}
      {undoItems.length ? <div role="status" aria-live="polite" className="fixed inset-x-4 bottom-24 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-highlight/30 bg-[#202020] p-3 font-13-md text-white shadow-xl"><span>프로젝트를 삭제했어요</span><button type="button" disabled={isUndoing} onClick={() => void undoHide()} className="inline-flex items-center gap-1 rounded-lg border border-highlight/50 px-3 py-2 text-highlight disabled:opacity-50"><RotateCcw className="size-3.5" aria-hidden />실행 취소</button></div> : null}
      <AnimatePresence>
        {isSelectionMode ? <motion.div data-project-selection-toolbar initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }} transition={{ duration: shouldReduceMotion ? 0 : 0.2 }} className="fixed inset-x-4 bottom-4 z-30 mx-auto flex max-w-2xl items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#202020]/95 p-3 text-white shadow-2xl backdrop-blur-xl" role="toolbar" aria-label="선택한 분석 기록 작업">
          <span className="font-13-md text-white/75">{selectionCountLabel(selectedIds.length)}</span>
          <div className="flex items-center gap-2"><button ref={commonTriggerRef} type="button" disabled={!isCommonEligible || isCreatingCommon} onClick={() => void createCommon()} className="rounded-lg border border-highlight/40 px-3 py-2 font-12-md text-highlight disabled:cursor-not-allowed disabled:opacity-35">{isCreatingCommon ? '기획 인사이트 준비 중' : '기획 인사이트'}</button><button ref={batchDeleteTriggerRef} type="button" disabled={!selectedItems.length || isCreatingCommon} onClick={openBatchDelete} className="rounded-lg border border-red-300/30 px-3 py-2 font-12-md text-red-100 disabled:cursor-not-allowed disabled:opacity-35">삭제</button><button type="button" disabled={isCreatingCommon} onClick={() => { setSelectedIds([]); setIsSelectionMode(false) }} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 font-12-md text-white/70 disabled:opacity-35"><X className="size-3.5" aria-hidden />취소</button></div>
        </motion.div> : null}
      </AnimatePresence>
      <ProjectHistoryActionModal key={action ? action.type === 'delete' ? `delete:${action.items.map(({ itemType, itemId }) => `${itemType}:${itemId}`).join('|')}` : `${action.type}:${action.item.itemType}:${action.item.itemId}` : 'closed'} action={action} categories={categories} onClose={() => setAction(null)} onEdit={editHistoryItem} onRename={renameHistoryItem} onDelete={deleteHistoryItems} />
      <CategorySettingsModal open={isCategorySettingsOpen} categories={categories} returnFocusRef={categorySettingsTriggerRef} onClose={() => setIsCategorySettingsOpen(false)} onCreate={async (name) => { await createCategory(name); await queryClient.invalidateQueries({ queryKey: ['project-history', userKey] }) }} onRename={async (id, name) => { await renameCategory(id, name); await queryClient.invalidateQueries({ queryKey: ['project-history', userKey] }) }} onDelete={async (id) => { await deleteCategory(id); if (categoryId === id) updateFilterUrl({ categoryId: null }); if (draftCategoryId === id) setDraftCategoryId(null); await queryClient.invalidateQueries({ queryKey: ['project-history', userKey] }) }} />
      <ProFeatureDialog open={Boolean(commonPlanError)} title={commonPlanError === 'beta_trial_exhausted' ? 'Beta 체험을 모두 사용했어요' : 'Pro 구독이 필요한 기능이에요'} onClose={() => setCommonPlanError(null)} returnFocusRef={commonTriggerRef} />
    </div>
  )
}
