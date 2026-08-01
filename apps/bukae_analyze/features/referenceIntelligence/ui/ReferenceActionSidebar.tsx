'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { PromptPhase } from '@/lib/types/api/referenceIntelligence'
import { startReferenceGuideGeneration } from '@/lib/services/referenceGuideGenerations'
import { requestReferencePrompt } from '../hooks/useReferenceIntelligence'
import { copyPromptText, PROMPT_PHASE_LABELS } from '../lib/prompt'

export function ReferenceActionSidebar({ referenceAnalysisId }: { referenceAnalysisId: string }) {
  const router = useRouter()
  const [phase, setPhase] = useState<PromptPhase>('PHASE_1')
  const [message, setMessage] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isGuideLoading, setIsGuideLoading] = useState(false)
  const [guideMessage, setGuideMessage] = useState<string | null>(null)

  const copyPrompt = async () => {
    setIsLoading(true)
    setMessage(null)
    try {
      const prompt = await requestReferencePrompt('INDIVIDUAL', referenceAnalysisId, phase)
      const copied = await copyPromptText(prompt.promptText)
      setMessage(copied ? '프롬프트를 복사했어요.' : '프롬프트를 불러왔지만 복사할 수 없습니다.')
    } catch {
      setMessage('프롬프트를 준비하지 못했습니다.')
    } finally {
      setIsLoading(false)
    }
  }

  const startGuideGeneration = async () => {
    setIsGuideLoading(true)
    setGuideMessage(null)
    try {
      const generation = await startReferenceGuideGeneration(referenceAnalysisId)
      router.push(`/shooting-guide?mode=reference&directGeneration=1&referenceAnalysisId=${encodeURIComponent(referenceAnalysisId)}&projectId=${encodeURIComponent(generation.projectId)}&generationRequestId=${encodeURIComponent(generation.generationRequestId)}`)
    } catch {
      setGuideMessage('촬영가이드 생성을 시작하지 못했습니다.')
    } finally {
      setIsGuideLoading(false)
    }
  }

  return (
    <aside className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4" aria-label="레퍼런스 분석 작업">
      <h2 className="font-15-bd text-white">다음 작업</h2>
      <button type="button" onClick={() => router.push(`/reference?compare=${encodeURIComponent(referenceAnalysisId)}`)} className="w-full rounded-xl bg-highlight px-4 py-3 text-left font-13-bd text-black">레퍼런스 비교하기</button>
      <div className="space-y-2">
        <label htmlFor="reference-prompt-phase" className="font-12-md text-white/60">프롬프트 단계</label>
        <select id="reference-prompt-phase" value={phase} onChange={(event) => setPhase(event.target.value as PromptPhase)} className="h-10 w-full rounded-lg border border-white/10 bg-black/20 px-3 font-13-rg text-white">
          {Object.entries(PROMPT_PHASE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button type="button" disabled={isLoading} onClick={copyPrompt} className="w-full rounded-xl border border-white/15 px-4 py-3 text-left font-13-md text-white disabled:opacity-50">{isLoading ? '준비 중…' : '프롬프트 복사'}</button>
      </div>
      <div className="rounded-xl border border-white/10 bg-black/10 p-2">
        <p className="px-2 py-1 font-12-bd text-white/60">고급 기능</p>
        <button type="button" disabled={isGuideLoading} onClick={startGuideGeneration} className="w-full rounded-lg border border-white/15 px-3 py-3 text-left font-13-md text-white disabled:cursor-wait disabled:opacity-60">
          {isGuideLoading ? '촬영가이드를 준비하는 중…' : '촬영가이드 생성하기'}
        </button>
      </div>
      {message && <p role="status" className="font-12-rg text-white/60">{message}</p>}
      {guideMessage && <p role="alert" className="font-12-rg text-white/60">{guideMessage}</p>}
    </aside>
  )
}
