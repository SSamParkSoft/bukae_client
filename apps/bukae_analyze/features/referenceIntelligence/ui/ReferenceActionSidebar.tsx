'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { startReferenceGuideGeneration } from '@/lib/services/referenceGuideGenerations'
import { buildInteractiveReferencePrompt, copyPromptText, type ReferencePromptProjection } from '../lib/prompt'

export function ReferenceActionSidebar({ referenceAnalysisId, projection }: { referenceAnalysisId: string; projection: ReferencePromptProjection }) {
  const router = useRouter()
  const [isPromptOpen, setIsPromptOpen] = useState(false)
  const [promptText, setPromptText] = useState<string | null>(null)
  const [copyMessage, setCopyMessage] = useState<string | null>(null)
  const [isGuideLoading, setIsGuideLoading] = useState(false)
  const [guideMessage, setGuideMessage] = useState<string | null>(null)

  const openPromptBuilder = () => {
    setPromptText(buildInteractiveReferencePrompt(projection))
    setCopyMessage(null)
    setIsPromptOpen(true)
  }

  const copyPrompt = async () => {
    try {
      const copied = await copyPromptText(promptText)
      setCopyMessage(copied ? '프롬프트를 복사했어요.' : '프롬프트를 복사하지 못했습니다.')
    } catch {
      setCopyMessage('프롬프트를 복사하지 못했습니다.')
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
        <button type="button" onClick={openPromptBuilder} className="w-full rounded-xl border border-white/15 px-4 py-3 text-left font-13-md text-white">프롬프트 만들기</button>
      </div>
      <div className="rounded-xl border border-white/10 bg-black/10 p-2">
        <p className="px-2 py-1 font-12-bd text-white/60">고급 기능</p>
        <button type="button" disabled={isGuideLoading} onClick={startGuideGeneration} className="w-full rounded-lg border border-white/15 px-3 py-3 text-left font-13-md text-white disabled:cursor-wait disabled:opacity-60">
          {isGuideLoading ? '촬영가이드를 준비하는 중…' : '촬영가이드 생성하기'}
        </button>
      </div>
      {guideMessage && <p role="alert" className="font-12-rg text-white/60">{guideMessage}</p>}
      {isPromptOpen && promptText ? (
        <div role="dialog" aria-modal="true" aria-labelledby="reference-prompt-dialog-title" className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#171717] p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-4">
              <h3 id="reference-prompt-dialog-title" className="font-16-bd text-white">프롬프트 만들기</h3>
              <button type="button" onClick={() => setIsPromptOpen(false)} className="rounded-lg px-2 py-1 font-13-md text-white/70 hover:text-white">닫기</button>
            </div>
            <pre className="mt-4 max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-xl bg-black/20 p-4 font-13-rg leading-relaxed text-white/80">{promptText}</pre>
            <div className="mt-4 flex items-center justify-end gap-3">
              {copyMessage && <p role="status" className="mr-auto font-12-rg text-white/60">{copyMessage}</p>}
              <button type="button" onClick={copyPrompt} className="rounded-xl bg-highlight px-4 py-3 font-13-bd text-black">복사하기</button>
            </div>
          </div>
        </div>
      ) : null}
    </aside>
  )
}
