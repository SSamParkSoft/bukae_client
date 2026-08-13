'use client'

import { useState, type ReactNode, type RefObject } from 'react'
import { ClipboardPenLine, Plus, Video, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { startReferenceGuideGeneration } from '@/lib/services/referenceGuideGenerations'
import { buildInteractiveReferencePrompt, copyPromptText, type ReferencePromptProjection } from '../lib/prompt'

type Panel = 'guide' | null

export function ReferenceActionSidebar({
  referenceAnalysisId,
  projection,
  onOpenSubmissionModal,
  submissionTriggerRef,
}: {
  referenceAnalysisId: string
  projection: ReferencePromptProjection
  onOpenSubmissionModal: () => void
  submissionTriggerRef: RefObject<HTMLButtonElement | null>
}) {
  const router = useRouter()
  const [activePanel, setActivePanel] = useState<Panel>(null)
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

  const closePanel = () => setActivePanel(null)

  return (
    <>
      <div className="fixed right-0 top-1/2 z-[60] flex -translate-y-1/2 flex-col gap-2 rounded-l-xl border border-r-0 border-white/15 bg-[#171717] p-2 shadow-xl">
        <ActionIcon label="추가 레퍼런스 분석하기" description="새 레퍼런스 영상을 분석합니다." icon={<Plus aria-hidden size={20} />} onClick={onOpenSubmissionModal} buttonRef={submissionTriggerRef} />
        <ActionIcon label="프롬프트 만들기" description="분석 결과를 바로 쓸 수 있는 프롬프트로 만듭니다." credit="200 크레딧" icon={<ClipboardPenLine aria-hidden size={20} />} onClick={openPromptBuilder} />
        <ActionIcon label="촬영가이드 생성하기" description="레퍼런스를 바탕으로 촬영가이드를 생성합니다." credit="1분 400 · 2분 500 · 3분 600 크레딧" icon={<Video aria-hidden size={20} />} onClick={() => setActivePanel('guide')} />
      </div>
      <div className={`fixed inset-0 z-[70] flex items-center justify-center p-4 transition ${activePanel ? 'pointer-events-auto bg-black/50 opacity-100' : 'pointer-events-none bg-transparent opacity-0'}`} aria-hidden={!activePanel}>
        <button type="button" tabIndex={activePanel ? 0 : -1} aria-label="작업 패널 닫기" onClick={closePanel} className="absolute inset-0 cursor-default" />
        <aside role="dialog" aria-modal="true" aria-label="촬영가이드 생성하기" className="relative w-full max-w-[420px] space-y-3 rounded-2xl border border-white/10 bg-[#171717] p-5 shadow-2xl">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-15-bd text-white">촬영가이드 생성하기</h2>
            <button type="button" tabIndex={activePanel ? 0 : -1} aria-label="촬영가이드 생성 모달 닫기" onClick={closePanel} className="inline-flex size-9 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white"><X aria-hidden size={18} /></button>
          </div>
          {activePanel === 'guide' ? <GuidePanel isLoading={isGuideLoading} message={guideMessage} onStart={startGuideGeneration} /> : null}
        </aside>
      </div>
      {isPromptOpen && promptText ? <div role="dialog" aria-modal="true" aria-labelledby="reference-prompt-dialog-title" className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4"><div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#171717] p-5 shadow-2xl"><div className="flex items-center justify-between gap-4"><h2 id="reference-prompt-dialog-title" className="font-16-bd text-white">프롬프트 만들기</h2><button type="button" onClick={() => setIsPromptOpen(false)} className="rounded-lg px-2 py-1 font-13-md text-white/70 hover:text-white">닫기</button></div><div className="mt-4"><PromptPanel promptText={promptText} copyMessage={copyMessage} onCopy={copyPrompt} /></div></div></div> : null}
    </>
  )
}

function ActionIcon({ label, description, credit, icon, onClick, buttonRef }: { label: string; description: string; credit?: string; icon: ReactNode; onClick: () => void; buttonRef?: RefObject<HTMLButtonElement | null> }) {
  return <div className="group relative"><button ref={buttonRef} type="button" aria-label={label} onClick={onClick} className="flex size-11 items-center justify-center rounded-lg text-white/75 transition-colors hover:bg-white/10 hover:text-highlight">{icon}</button><div role="tooltip" className="pointer-events-none absolute right-full top-1/2 mr-3 w-64 -translate-y-1/2 rounded-xl border border-white/10 bg-[#202020] p-3 opacity-0 shadow-xl transition-opacity group-hover:opacity-100"><p className="font-13-bd text-white">{label}</p><p className="mt-1 font-12-rg text-white/60">{description}</p>{credit ? <p className="mt-2 font-12-md text-highlight">{credit}</p> : null}</div></div>
}

function PromptPanel({ promptText, copyMessage, onCopy }: { promptText: string; copyMessage: string | null; onCopy: () => void }) {
  return <><p className="font-13-rg text-white/60">200 크레딧이 차감됩니다.</p><pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-xl bg-black/20 p-4 font-13-rg leading-relaxed text-white/80">{promptText}</pre><button type="button" onClick={onCopy} className="w-full rounded-xl bg-highlight px-4 py-3 font-13-bd text-black">복사하기</button>{copyMessage && <p role="status" className="font-12-rg text-white/60">{copyMessage}</p>}</>
}

function GuidePanel({ isLoading, message, onStart }: { isLoading: boolean; message: string | null; onStart: () => void }) {
  return <><table className="w-full text-left font-13-rg text-white/75"><caption className="mb-2 text-left font-13-md text-white">영상 길이별 크레딧</caption><tbody><tr><th className="py-2 font-13-md">1분 이하</th><td className="py-2 text-right">400 크레딧</td></tr><tr><th className="border-t border-white/10 py-2 font-13-md">2분 이하</th><td className="border-t border-white/10 py-2 text-right">500 크레딧</td></tr><tr><th className="border-t border-white/10 py-2 font-13-md">3분 이하</th><td className="border-t border-white/10 py-2 text-right">600 크레딧</td></tr></tbody></table><button type="button" disabled={isLoading} onClick={onStart} className="w-full rounded-lg bg-highlight px-3 py-3 text-center font-13-bd text-black transition-colors hover:bg-white disabled:cursor-wait disabled:opacity-60">{isLoading ? '촬영가이드를 준비하는 중…' : '촬영가이드 생성하기'}</button>{message && <p role="alert" className="font-12-rg text-white/60">{message}</p>}</>
}
