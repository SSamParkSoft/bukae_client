'use client'

import type { ReferenceHistoryItem } from '@/lib/types/domain/referenceIntelligence'
import { getSelectionLimit, isValidCommonSelection, toggleSelection } from '../lib/selection'

export function ReferenceHistorySelector({
  items,
  plan,
  selectedIds,
  onChange,
}: {
  items: ReferenceHistoryItem[]
  plan: 'BETA' | 'PRO'
  selectedIds: string[]
  onChange: (ids: string[]) => void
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
          return (
            <button key={item.referenceAnalysisId} type="button" aria-pressed={selected} onClick={() => onChange(toggleSelection(selectedIds, item.referenceAnalysisId, plan))} className={selected ? 'rounded-xl border border-highlight/70 bg-highlight/10 p-4 text-left' : 'rounded-xl border border-white/10 bg-white/[0.03] p-4 text-left'}>
              <span className="block font-14-md text-white">{item.title}</span>
              <span className="mt-1 block truncate font-12-rg text-white/50">{item.sourceUrl}</span>
              {item.summary3Lines && <span className="mt-2 block font-12-rg text-white/65">{item.summary3Lines[0]}</span>}
            </button>
          )
        })}
      </div>
      <p className={isValidCommonSelection(selectedIds.length, plan) ? 'font-13-md text-highlight' : 'font-13-md text-white/60'}>{selectedIds.length}/{max} 선택 · 최소 {min}개</p>
    </section>
  )
}
