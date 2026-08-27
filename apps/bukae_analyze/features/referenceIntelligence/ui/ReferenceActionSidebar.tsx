'use client'

import { useState, type ReactNode, type RefObject } from 'react'
import { ClipboardPenLine, Plus, X } from 'lucide-react'
import { buildInteractiveReferencePrompt, copyPromptText, type ReferencePromptProjection } from '../lib/prompt'

export interface ReferenceActionSidebarProps {
  projection: ReferencePromptProjection
  onOpenSubmissionModal: () => void
  submissionTriggerRef: RefObject<HTMLButtonElement | null>
}

export function ReferenceActionSidebar({ projection, onOpenSubmissionModal, submissionTriggerRef }: ReferenceActionSidebarProps) {
  const [isPromptOpen, setIsPromptOpen] = useState(false)
  const [isAgentPickerOpen, setIsAgentPickerOpen] = useState(false)
  const promptText = buildInteractiveReferencePrompt(projection)

  const copyPrompt = async () => {
    const copied = await copyPromptText(promptText).catch(() => false)
    if (copied) setIsAgentPickerOpen(true)
  }

  return <>
    <div className="fixed right-0 top-1/2 z-[60] flex -translate-y-1/2 flex-col gap-2 rounded-l-xl border border-r-0 border-white/15 bg-[#171717] p-2 shadow-xl">
      <ActionIcon label="추가 레퍼런스 분석하기" description="새 레퍼런스 영상을 분석합니다." icon={<Plus aria-hidden size={20} />} onClick={onOpenSubmissionModal} buttonRef={submissionTriggerRef} />
      <ActionIcon label="해석 복사하기" description="표시된 프레임워크 해석을 복사합니다." icon={<ClipboardPenLine aria-hidden size={20} />} onClick={() => setIsPromptOpen(true)} />
    </div>
    {isPromptOpen ? <div role="dialog" aria-modal="true" aria-labelledby="reference-prompt-dialog-title" className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4"><div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#171717] p-5 shadow-2xl"><div className="flex items-center justify-between gap-4"><h2 id="reference-prompt-dialog-title" className="font-16-bd text-white">프레임워크 해석 복사</h2><button type="button" aria-label="프레임워크 해석 복사 모달 닫기" onClick={() => setIsPromptOpen(false)} className="inline-flex size-9 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white"><X aria-hidden size={18} /></button></div><PromptPanel promptText={promptText} isAgentPickerOpen={isAgentPickerOpen} onCloseAgentPicker={() => setIsAgentPickerOpen(false)} onCopy={copyPrompt} /></div></div> : null}
  </>
}

function ActionIcon({ label, description, icon, onClick, buttonRef }: { label: string; description: string; icon: ReactNode; onClick: () => void; buttonRef?: RefObject<HTMLButtonElement | null> }) {
  return <div className="group relative"><button ref={buttonRef} type="button" aria-label={label} onClick={onClick} className="flex size-11 items-center justify-center rounded-lg text-white/75 transition-colors hover:bg-white/10 hover:text-highlight">{icon}</button><div role="tooltip" className="pointer-events-none absolute right-full top-1/2 mr-3 w-64 -translate-y-1/2 rounded-xl border border-white/10 bg-[#202020] p-3 opacity-0 shadow-xl transition-opacity group-hover:opacity-100"><p className="font-13-bd text-white">{label}</p><p className="mt-1 font-12-rg text-white/60">{description}</p></div></div>
}

function PromptPanel({ promptText, isAgentPickerOpen, onCloseAgentPicker, onCopy }: { promptText: string; isAgentPickerOpen: boolean; onCloseAgentPicker: () => void; onCopy: () => void }) {
  return <><pre className="mt-4 max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-xl bg-black/20 p-4 font-12-rg leading-relaxed text-white/80">{promptText}</pre><div className="relative mt-4"><div className={`pointer-events-none absolute inset-x-0 bottom-full mb-2 origin-bottom transition-all duration-200 ${isAgentPickerOpen ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}><div className={`relative rounded-xl border border-white/10 bg-[#202020] p-3 shadow-xl ${isAgentPickerOpen ? 'pointer-events-auto' : ''}`}><button type="button" aria-label="AI 서비스 선택 닫기" onClick={onCloseAgentPicker} className="absolute right-2 top-2 inline-flex size-7 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"><X aria-hidden size={16} /></button><p className="pr-7 font-12-rg text-white/70">복사한 해석을 원하는 도구에 붙여넣어 보세요.</p></div></div><button type="button" onClick={() => void onCopy()} className="w-full rounded-lg bg-highlight px-3 py-3 font-13-bd text-black transition-colors hover:bg-white">해석 복사하기</button></div></>
}
