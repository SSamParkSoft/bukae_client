'use client'

import { useId, useRef, type RefObject } from 'react'
import { ClipboardPenLine, FileText, LockKeyhole, Plus, X } from 'lucide-react'
import { ModalPortal } from '@/components/overlay/ModalPortal'
import { REFERENCE_IDEATION_ARTIFACT_COSTS } from '@/lib/config/referenceIdeationArtifacts'
import type { ReferenceIdeation } from '@/lib/types/domain/referenceIdeation'
import { useDialogFocus } from '@/features/settings/hooks/useDialogFocus'
import { useReferenceIdeationPrompt } from '../hooks/useReferenceIdeationPrompt'
import { useReferenceIdeationReport } from '../hooks/useReferenceIdeationReport'
import { ReferenceIdeationReportDialog } from './ReferenceIdeationReportDialog'

export function ReferenceIdeationActionSidebar({
  ideation,
  onArtifactUnlocked,
  onOpenSubmissionModal,
  submissionTriggerRef,
}: {
  ideation: ReferenceIdeation
  onArtifactUnlocked: (entitlement: Pick<ReferenceIdeation, 'referenceIdeationId' | 'promptUnlocked' | 'reportUnlocked'>) => void
  onOpenSubmissionModal: () => void
  submissionTriggerRef: RefObject<HTMLButtonElement | null>
}) {
  const tooltipId = useId()
  const promptTriggerRef = useRef<HTMLButtonElement>(null)
  const reportTriggerRef = useRef<HTMLButtonElement>(null)
  const prompt = useReferenceIdeationPrompt(ideation, onArtifactUnlocked)
  const report = useReferenceIdeationReport(ideation, onArtifactUnlocked)
  const busy = prompt.phase !== 'idle' || report.phase !== 'idle'
  const actions = [
    { label: '추가 레퍼런스 분석하기', description: '새 레퍼런스 영상을 분석합니다.', Icon: Plus, pending: false, triggerRef: submissionTriggerRef, onClick: onOpenSubmissionModal },
    { label: '프롬프트 만들기', description: ideation.promptUnlocked ? '잠금 해제됨 · 프롬프트를 다시 확인하고 복사합니다.' : `잠김 · ${REFERENCE_IDEATION_ARTIFACT_COSTS.PROMPT} 크레딧으로 프롬프트를 만듭니다.`, Icon: ClipboardPenLine, pending: busy, locked: !ideation.promptUnlocked, triggerRef: promptTriggerRef, onClick: () => void prompt.start() },
    { label: '레퍼런스 리포트 생성하기', description: ideation.reportUnlocked ? '잠금 해제됨 · PDF를 다시 생성하고 다운로드합니다.' : `잠김 · ${REFERENCE_IDEATION_ARTIFACT_COSTS.REPORT} 크레딧으로 PDF를 만듭니다.`, Icon: FileText, pending: busy, locked: !ideation.reportUnlocked, triggerRef: reportTriggerRef, onClick: () => void report.start() },
  ]

  return (
    <>
    <div role="group" aria-label="레퍼런스 기획 작업" className="fixed right-0 top-1/2 z-[60] flex -translate-y-1/2 flex-col gap-2 rounded-l-xl border border-r-0 border-white/15 bg-[#171717] p-2 shadow-xl">
      {actions.map(({ label, description, Icon, pending, locked, triggerRef, onClick }, index) => (
        <div key={label} className="group relative">
          <button
            ref={triggerRef}
            type="button"
            aria-label={label}
            aria-describedby={`${tooltipId}-${index}`}
            aria-disabled={pending || undefined}
            onClick={pending ? undefined : onClick}
            className="relative flex size-11 items-center justify-center rounded-lg text-white/75 transition-colors hover:bg-white/10 hover:text-highlight focus-visible:outline-2 focus-visible:outline-highlight aria-disabled:cursor-not-allowed aria-disabled:opacity-40"
          >
            <Icon aria-hidden size={20} />
            {locked ? <LockKeyhole aria-hidden size={10} className="absolute bottom-1 right-1" /> : null}
          </button>
          <div id={`${tooltipId}-${index}`} role="tooltip" className="pointer-events-none absolute right-full top-1/2 mr-3 w-64 -translate-y-1/2 rounded-xl border border-white/10 bg-[#202020] p-3 opacity-0 shadow-xl transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
            <p className="font-13-bd text-white">{label}</p>
            <p className="mt-1 font-12-rg text-white/60">{description}</p>
          </div>
        </div>
      ))}
    </div>
    <IdeationPromptDialog prompt={prompt} triggerRef={promptTriggerRef} />
    <ReferenceIdeationReportDialog report={report} triggerRef={reportTriggerRef} />
    </>
  )
}

function IdeationPromptDialog({ prompt, triggerRef }: {
  prompt: ReturnType<typeof useReferenceIdeationPrompt>
  triggerRef: RefObject<HTMLButtonElement | null>
}) {
  const titleId = useId()
  const open = prompt.phase !== 'idle'
  const dialogRef = useDialogFocus({ open, onClose: prompt.close, returnFocusRef: triggerRef })
  if (!open) return null

  const purchasing = prompt.phase === 'confirm' || prompt.phase === 'unlocking'
  const unlocking = prompt.phase === 'unlocking'
  const ready = prompt.phase === 'ready'

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4">
        <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-busy={prompt.phase === 'preparing' || unlocking} className={`max-h-[90dvh] w-full overflow-y-auto rounded-2xl border border-white/15 bg-[#171717] p-5 shadow-2xl ${ready ? 'max-w-2xl' : 'max-w-sm'}`}>
          <div className="flex items-center justify-between gap-4">
            <h2 id={titleId} className="font-16-bd text-white">{purchasing ? '프롬프트를 만들까요?' : '프롬프트 만들기'}</h2>
            {!purchasing ? <button type="button" aria-label="프롬프트 모달 닫기" onClick={prompt.close} className="inline-flex size-9 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"><X aria-hidden size={18} /></button> : null}
          </div>
          {prompt.phase === 'preparing' ? <p role="status" className="mt-3 font-13-rg text-white/75">원본 분석을 확인하고 프롬프트를 준비하고 있어요. 아직 크레딧은 차감되지 않습니다.</p> : null}
          {purchasing ? <>
            <p className="mt-3 font-13-rg text-white/75">두 레퍼런스의 분석과 4개 기획을 바탕으로 바로 활용할 수 있는 프롬프트를 만들어요.</p>
            <p className="mt-2 font-13-md text-highlight">진행하면 {REFERENCE_IDEATION_ARTIFACT_COSTS.PROMPT} 크레딧이 차감됩니다.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={prompt.close} disabled={unlocking} className="rounded-lg px-4 py-2 font-13-md text-white/70 hover:bg-white/10 disabled:cursor-wait disabled:opacity-60">취소</button>
              <button type="button" onClick={() => void prompt.confirm()} disabled={unlocking} className="rounded-lg bg-highlight px-4 py-2 font-13-bd text-black hover:bg-white disabled:cursor-wait disabled:opacity-60">{unlocking ? '처리 중…' : '만들기'}</button>
            </div>
          </> : null}
          {prompt.phase === 'error' ? <>
            <p role="alert" className="mt-3 font-13-rg text-red-200">{prompt.error}</p>
            <div className="mt-5 flex justify-end"><button type="button" onClick={() => void prompt.retry()} className="rounded-lg bg-white/10 px-4 py-2 font-13-md text-white hover:bg-white/20">다시 시도</button></div>
          </> : null}
          {ready && prompt.promptText ? <>
            <pre className="mt-4 max-h-[55dvh] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-white/10 bg-black/20 p-4 font-12-rg leading-relaxed text-white/80">{prompt.promptText}</pre>
            {prompt.copyError ? <p role="alert" className="mt-2 font-12-rg text-red-200">{prompt.copyError}</p> : null}
            <div className="mt-4 flex justify-end"><button type="button" onClick={() => void prompt.copy()} className="rounded-lg bg-highlight px-4 py-2 font-13-bd text-black hover:bg-white">프롬프트 복사</button></div>
            {prompt.copied ? <div className="mt-4 rounded-xl border border-white/10 p-3">
              <p role="status" className="font-13-md text-white">복사했어요. 사용할 AI에 붙여넣어 주세요.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {Object.entries({ ChatGPT: 'https://chatgpt.com/', Claude: 'https://claude.ai/new', Gemini: 'https://gemini.google.com/app', Grok: 'https://grok.com/' }).map(([label, href]) => <a key={label} href={href} target="_blank" rel="noreferrer" className="rounded-lg bg-white/10 px-3 py-2 font-12-md text-white hover:bg-white hover:text-black">{label}</a>)}
              </div>
            </div> : null}
          </> : null}
        </div>
      </div>
    </ModalPortal>
  )
}
