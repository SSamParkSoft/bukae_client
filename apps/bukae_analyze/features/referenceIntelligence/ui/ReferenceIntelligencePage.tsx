'use client'

import { useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { PageTitle } from '@/components/page/PageTitle'
import { useReferenceHistory, useReferenceIntelligence, useReferenceSubmission } from '../hooks/useReferenceIntelligence'
import { ReferenceActionSidebar } from './ReferenceActionSidebar'
import { ReferenceHistorySelector } from './ReferenceHistorySelector'
import { ReferenceIndividualView } from './ReferenceIndividualView'
import { ReferenceMobileStatus } from './ReferenceMobileStatus'

export function ReferenceIntelligencePage() {
  const searchParams = useSearchParams()
  const requestedId = searchParams.get('analysisId')
  const [sourceUrl, setSourceUrl] = useState('')
  const [title, setTitle] = useState('')
  const [categoryIds, setCategoryIds] = useState('')
  const [memo, setMemo] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>(requestedId ? [requestedId] : [])
  const [plan] = useState<'BETA' | 'PRO'>('PRO')
  const { isSubmitting, submitted, error: submitError, submit } = useReferenceSubmission()
  const analysisId = submitted?.referenceAnalysisId ?? requestedId
  const { status, result, error } = useReferenceIntelligence(analysisId)
  const { history, isLoading: isHistoryLoading } = useReferenceHistory()
  const historyItems = useMemo(() => history?.items ?? [], [history])

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!sourceUrl.trim()) return
    await submit({
      sourceUrl: sourceUrl.trim(),
      title: title.trim(),
      categoryIds: categoryIds.split(',').map((id) => id.trim()).filter(Boolean),
      memo: memo.trim() || null,
    })
  }

  return (
    <div className="mx-auto w-full max-w-[1296px] space-y-8 px-8 py-10">
      <PageTitle title="레퍼런스 인텔리전스" description="영상 하나의 흐름부터 레퍼런스 간 공통 패턴까지 살펴보세요." />
      {!analysisId && (
        <form onSubmit={handleSubmit} className="grid gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-6">
          <label className="font-13-md text-white/70">레퍼런스 URL<input value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-black/20 px-3 text-white outline-none" placeholder="YouTube Shorts, Instagram Reels, TikTok URL" required /></label>
          <label className="font-13-md text-white/70">제목<input value={title} onChange={(event) => setTitle(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-black/20 px-3 text-white outline-none" placeholder="레퍼런스 이름" /></label>
          <label className="font-13-md text-white/70">카테고리 ID<input value={categoryIds} onChange={(event) => setCategoryIds(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-black/20 px-3 text-white outline-none" placeholder="여러 개는 쉼표로 구분" /></label>
          <label className="font-13-md text-white/70">메모<textarea value={memo} onChange={(event) => setMemo(event.target.value)} className="mt-2 min-h-20 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-white outline-none" /></label>
          <button type="submit" disabled={isSubmitting} className="mt-2 rounded-xl bg-highlight px-4 py-3 font-14-bd text-black disabled:opacity-50">{isSubmitting ? '분석 요청 중…' : '레퍼런스 분석 시작'}</button>
          {submitError && <p role="alert" className="font-13-rg text-red-200">{submitError}</p>}
        </form>
      )}
      {status && <ReferenceMobileStatus status={status.status} failure={status.failure} />}
      {Boolean(error) && <p role="alert" className="font-14-rg text-red-200">분석 상태를 확인하지 못했습니다.</p>}
      {result && analysisId && <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]"><ReferenceIndividualView result={result} /><ReferenceActionSidebar referenceAnalysisId={analysisId} /></div>}
      {!result && !isHistoryLoading && historyItems.length > 0 && (
        <ReferenceHistorySelector items={historyItems.map((item) => ({ ...item, title: item.title ?? '제목 없는 레퍼런스' }))} plan={plan} selectedIds={selectedIds} onChange={setSelectedIds} />
      )}
    </div>
  )
}
