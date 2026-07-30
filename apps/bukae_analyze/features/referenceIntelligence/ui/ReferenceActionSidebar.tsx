'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { PromptPhase } from '@/lib/types/api/referenceIntelligence'
import { requestReferencePrompt } from '../hooks/useReferenceIntelligence'
import { copyPromptText, PROMPT_PHASE_LABELS } from '../lib/prompt'

export function ReferenceActionSidebar({ referenceAnalysisId }: { referenceAnalysisId: string }) {
  const router = useRouter()
  const [phase, setPhase] = useState<PromptPhase>('PHASE_1')
  const [message, setMessage] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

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
      <button type="button" onClick={() => router.push(`/shooting-guide?referenceAnalysisId=${encodeURIComponent(referenceAnalysisId)}`)} className="w-full rounded-xl border border-white/15 px-4 py-3 text-left font-13-md text-white">고급 촬영 가이드 열기</button>
      {message && <p role="status" className="font-12-rg text-white/60">{message}</p>}
    </aside>
  )
}
