'use client'

import type { ReferenceHistoryItem } from '@/lib/types/domain/referenceIntelligence'
import { getSelectionLimit, isValidCommonSelection, toggleSelection } from '../lib/selection'

const STATUS_LABELS: Record<ReferenceHistoryItem['status'], string> = {
  QUEUED: '대기 중',
  METADATA_PENDING: '영상 확인 중',
  ANALYZING: '분석 중',
  PERSISTING: '결과 저장 중',
  COMPLETED: '완료',
  FAILED: '실패',
  EXPIRED: '만료',
}

const IN_PROGRESS_STATUSES = new Set<ReferenceHistoryItem['status']>([
  'QUEUED',
  'METADATA_PENDING',
  'ANALYZING',
  'PERSISTING',
])

export function ReferenceHistorySelector({
  items,
  plan,
  selectedIds,
  onChange,
  onRetry,
}: {
  items: ReferenceHistoryItem[]
  plan: 'BETA' | 'PRO'
  selectedIds: string[]
  onChange: (ids: string[]) => void
  onRetry?: (item: ReferenceHistoryItem) => void
}) {
  const { min, max } = getSelectionLimit(plan)
  return (
    <section aria-labelledby="reference-history-selector-title" className="space-y-4">
      <div>
        <h2 id="reference-history-selector-title" className="font-18-bd text-white">비교할 레퍼런스 선택</h2>
        <p className="mt-1 font-13-rg text-white/60">{plan === 'BETA' ? 'Beta는 정확히 2개' : 'Pro는 2–5개'}를 선택하세요.</p>
      </div>
      <div className="grid gap-3">
        {items.map((item) => {
          const selected = selectedIds.includes(item.referenceAnalysisId)
          const isCompleted = item.status === 'COMPLETED'
          const content = (
            <>
              <div className="flex items-start justify-between gap-3">
                <span className="block font-14-md text-white">{item.title}</span>
                <span
                  aria-label={`상태: ${STATUS_LABELS[item.status]}`}
                  className={IN_PROGRESS_STATUSES.has(item.status)
                    ? 'shrink-0 rounded-full border border-highlight/40 px-2 py-1 font-11-md text-highlight'
                    : item.status === 'COMPLETED'
                      ? 'shrink-0 rounded-full border border-white/20 px-2 py-1 font-11-md text-white/70'
                      : 'shrink-0 rounded-full border border-red-300/30 px-2 py-1 font-11-md text-red-200'}
                >
                  {STATUS_LABELS[item.status]}
                </span>
              </div>
              <span className="mt-1 block truncate font-12-rg text-white/50">{item.sourceUrl}</span>
              {item.result?.videoSummary.threeLineSummary[0] && <span className="mt-2 block font-12-rg text-white/65">{item.result.videoSummary.threeLineSummary[0]}</span>}
              {item.failure && <span className="mt-2 block font-12-rg text-red-200/80">{item.failure.message}</span>}
            </>
          )

          return (
            <div key={item.referenceAnalysisId} className="space-y-2">
              {isCompleted ? (
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onChange(toggleSelection(selectedIds, item.referenceAnalysisId, plan))}
                  className={selected ? 'w-full rounded-xl border border-highlight/70 bg-highlight/10 p-4 text-left' : 'w-full rounded-xl border border-white/10 bg-white/[0.03] p-4 text-left'}
                >
                  {content}
                </button>
              ) : (
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-left" aria-disabled="true">
                  {content}
                </div>
              )}
              {onRetry && (item.status === 'FAILED' || item.status === 'EXPIRED') ? (
                <button
                  type="button"
                  onClick={() => onRetry(item)}
                  className="ml-4 font-13-md text-highlight underline-offset-4 hover:underline"
                >
                  다시 분석하기
                </button>
              ) : null}
            </div>
          )
        })}
      </div>
      <p className={isValidCommonSelection(selectedIds.length, plan) ? 'font-13-md text-highlight' : 'font-13-md text-white/60'}>{selectedIds.length}/{max} 선택 · 최소 {min}개</p>
    </section>
  )
}
