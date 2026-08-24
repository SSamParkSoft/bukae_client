'use client'

import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ClipboardPenLine, FileText, Plus, X } from 'lucide-react'
import { ServiceResponseError } from '@/lib/services/apiError'
import { unlockReferenceArtifact } from '@/lib/services/referenceIntelligence'
import { invalidateAccountRecoveryCaches, invalidateCreditCaches } from '@/lib/services/creditQuery'
import type { ReferenceArtifactType, ReferenceArtifactUnlockResponseDto } from '@/lib/types/api/referenceIntelligence'
import { createReferenceReportBlob, ReferenceReportError } from '../lib/referenceReportPdf'
import { buildInteractiveReferencePrompt, copyPromptText, type ReferencePromptProjection } from '../lib/prompt'
import { validateReferenceReportInput, type ReferenceReportInput } from '../lib/referenceReport'

type Panel = 'report' | null
type ReportPanelState = 'idle' | 'unlocking' | 'generating' | 'ready' | 'error'
type ArtifactUnlockState = 'idle' | 'unlocking' | 'error'

export interface ReferenceActionSidebarProps {
  referenceAnalysisId: string
  promptUnlocked: boolean
  reportUnlocked: boolean
  onArtifactUnlocked: (entitlement: ReferenceArtifactUnlockResponseDto) => void
  onArtifactRecovery: () => void
  reportInput: ReferenceReportInput
  projection: ReferencePromptProjection
  onOpenSubmissionModal: () => void
  submissionTriggerRef: RefObject<HTMLButtonElement | null>
}

export function ReferenceActionSidebar({
  referenceAnalysisId,
  promptUnlocked,
  reportUnlocked,
  onArtifactUnlocked,
  onArtifactRecovery,
  reportInput,
  projection,
  onOpenSubmissionModal,
  submissionTriggerRef,
}: ReferenceActionSidebarProps) {
  const queryClient = useQueryClient()
  const [activePanel, setActivePanel] = useState<Panel>(null)
  const [isPromptConfirmOpen, setIsPromptConfirmOpen] = useState(false)
  const [isReportConfirmOpen, setIsReportConfirmOpen] = useState(false)
  const [isPromptOpen, setIsPromptOpen] = useState(false)
  const [promptText, setPromptText] = useState<string | null>(null)
  const [isAgentPickerOpen, setIsAgentPickerOpen] = useState(false)
  const [reportState, setReportState] = useState<ReportPanelState>('idle')
  const [reportMessage, setReportMessage] = useState<string | null>(null)
  const [promptUnlockState, setPromptUnlockState] = useState<ArtifactUnlockState>('idle')
  const [reportUnlockState, setReportUnlockState] = useState<ArtifactUnlockState>('idle')
  const [promptUnlockMessage, setPromptUnlockMessage] = useState<string | null>(null)
  const [reportObjectUrl, setReportObjectUrl] = useState<string | null>(null)
  const currentReferenceAnalysisIdRef = useRef(referenceAnalysisId)
  const isMountedRef = useRef(true)
  const reportObjectUrlRef = useRef<string | null>(null)
  const previewWindowRef = useRef<Window | null>(null)
  const isGeneratingRef = useRef(false)

  const unlockArtifact = async (
    artifactType: ReferenceArtifactType,
    state: ArtifactUnlockState,
    setState: (state: ArtifactUnlockState) => void,
    setMessage: (message: string | null) => void,
    label: string
  ): Promise<boolean> => {
    if (state === 'unlocking') return false

    setState('unlocking')
    setMessage(null)

    try {
      const entitlement = await unlockReferenceArtifact(referenceAnalysisId, artifactType)
      if (!isMountedRef.current || currentReferenceAnalysisIdRef.current !== referenceAnalysisId) return false

      const artifactUnlocked = artifactType === 'PROMPT'
        ? entitlement.promptUnlocked
        : entitlement.reportUnlocked
      if (
        entitlement.referenceAnalysisId !== referenceAnalysisId ||
        entitlement.artifactType !== artifactType ||
        !entitlement.unlocked ||
        !artifactUnlocked
      ) {
        throw new Error('The artifact entitlement response did not grant the requested artifact.')
      }

      onArtifactUnlocked(entitlement)
      setState('idle')
      void invalidateCreditCaches(queryClient)
      return true
    } catch (error) {
      if (!isMountedRef.current || currentReferenceAnalysisIdRef.current !== referenceAnalysisId) return false
      setState('error')
      setMessage(getArtifactUnlockErrorMessage(error, label))
      if (requiresArtifactRecovery(error)) {
        void invalidateAccountRecoveryCaches(queryClient)
        onArtifactRecovery()
      }
      return false
    }
  }

  const releaseReportObjectUrl = () => {
    if (reportObjectUrlRef.current) {
      URL.revokeObjectURL(reportObjectUrlRef.current)
      reportObjectUrlRef.current = null
    }
    setReportObjectUrl(null)
  }

  const closePreviewWindow = () => {
    if (previewWindowRef.current && !previewWindowRef.current.closed) {
      previewWindowRef.current.close()
    }
    previewWindowRef.current = null
  }

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
      releaseReportObjectUrl()
      closePreviewWindow()
    }
  }, [])

  const confirmPromptUnlock = async () => {
    const unlocked = promptUnlocked || await unlockArtifact('PROMPT', promptUnlockState, setPromptUnlockState, setPromptUnlockMessage, '프롬프트')
    if (!unlocked || !isMountedRef.current || currentReferenceAnalysisIdRef.current !== referenceAnalysisId) return
    setPromptText(buildInteractiveReferencePrompt(projection))
    setIsPromptConfirmOpen(false)
    setIsAgentPickerOpen(false)
    setIsPromptOpen(true)
  }

  const copyPrompt = async () => {
    const copied = await copyPromptText(promptText).catch(() => false)
    if (copied) setIsAgentPickerOpen(true)
  }

  const startReportGeneration = async () => {
    if (isGeneratingRef.current) return

    setIsReportConfirmOpen(false)
    setActivePanel('report')
    setReportMessage(null)
    setReportState('unlocking')
    const validation = validateReferenceReportInput(reportInput)
    if (!validation.ok) {
      setReportState('error')
      setReportMessage(validation.message)
      return
    }

    releaseReportObjectUrl()
    closePreviewWindow()
    const unlocked = reportUnlocked || await unlockArtifact('REPORT', reportUnlockState, setReportUnlockState, setReportMessage, '레퍼런스 리포트')
    if (!unlocked || !isMountedRef.current || currentReferenceAnalysisIdRef.current !== referenceAnalysisId) {
      closePreviewWindow()
      if (isMountedRef.current && currentReferenceAnalysisIdRef.current === referenceAnalysisId) setReportState('error')
      return
    }

    isGeneratingRef.current = true
    setReportState('generating')

    try {
      const blob = await createReferenceReportBlob(reportInput)
      const objectUrl = URL.createObjectURL(blob)
      if (!isMountedRef.current || currentReferenceAnalysisIdRef.current !== referenceAnalysisId) {
        URL.revokeObjectURL(objectUrl)
        closePreviewWindow()
        return
      }
      reportObjectUrlRef.current = objectUrl
      setReportObjectUrl(objectUrl)
      setReportState('ready')
      const previewWindow = window.open('', '_blank')
      previewWindowRef.current = previewWindow
      if (previewWindow && !previewWindow.closed) {
        previewWindow.location.href = objectUrl
        setReportMessage('레퍼런스 리포트를 새 탭에서 열었습니다. 아래 버튼으로도 다운로드할 수 있습니다.')
      } else {
        setReportMessage('미리보기 탭을 열지 못했습니다. 아래 다운로드 버튼을 눌러주세요.')
      }
    } catch (error) {
      releaseReportObjectUrl()
      closePreviewWindow()
      if (!isMountedRef.current || currentReferenceAnalysisIdRef.current !== referenceAnalysisId) return
      setReportState('error')
      setReportMessage(error instanceof ReferenceReportError ? error.message : '레퍼런스 리포트를 만들지 못했습니다.')
    } finally {
      isGeneratingRef.current = false
    }
  }

  const closePanel = () => {
    if (reportState === 'unlocking' || reportState === 'generating') return
    setActivePanel(null)
  }

  const isReportBusy = reportState === 'unlocking' || reportState === 'generating'

  return (
    <>
      <div className="fixed right-0 top-1/2 z-[60] flex -translate-y-1/2 flex-col gap-2 rounded-l-xl border border-r-0 border-white/15 bg-[#171717] p-2 shadow-xl">
        <ActionIcon label="추가 레퍼런스 분석하기" description="새 레퍼런스 영상을 분석합니다." icon={<Plus aria-hidden size={20} />} onClick={onOpenSubmissionModal} buttonRef={submissionTriggerRef} />
        <ActionIcon label="프롬프트 만들기" description="분석 결과를 바로 쓸 수 있는 프롬프트로 만듭니다." credit="200 크레딧" icon={<ClipboardPenLine aria-hidden size={20} />} onClick={() => promptUnlocked ? void confirmPromptUnlock() : setIsPromptConfirmOpen(true)} disabled={promptUnlockState === 'unlocking'} />
        <ActionIcon label="레퍼런스 리포트 생성하기" description="분석결과를 PDF로 다운로드하세요." credit="100 크레딧" icon={<FileText aria-hidden size={20} />} onClick={() => reportUnlocked ? void startReportGeneration() : setIsReportConfirmOpen(true)} disabled={isReportBusy || reportUnlockState === 'unlocking'} />
      </div>
      {promptUnlockMessage ? <p role="alert" className="fixed right-3 top-3 z-[80] max-w-[280px] rounded-lg border border-red-400/30 bg-red-500/10 p-3 font-12-md text-red-100">{promptUnlockMessage}</p> : null}
      {isPromptConfirmOpen ? <div role="dialog" aria-modal="true" aria-labelledby="reference-prompt-confirm-title" className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4"><div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#171717] p-5 shadow-2xl"><h2 id="reference-prompt-confirm-title" className="font-16-bd text-white">프롬프트를 만들까요?</h2><p className="mt-3 font-13-rg text-white/75">레퍼런스 분석을 바탕으로 바로 활용할 수 있는 프롬프트를 만들어요.</p><p className="mt-2 font-13-md text-highlight">진행하면 200 크레딧이 차감됩니다.</p><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setIsPromptConfirmOpen(false)} disabled={promptUnlockState === 'unlocking'} className="rounded-lg px-4 py-2 font-13-md text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-wait disabled:opacity-60">취소</button><button type="button" onClick={() => void confirmPromptUnlock()} disabled={promptUnlockState === 'unlocking'} className="rounded-lg bg-highlight px-4 py-2 font-13-bd text-black transition-colors hover:bg-white disabled:cursor-wait disabled:opacity-60">{promptUnlockState === 'unlocking' ? '처리 중…' : '만들기'}</button></div></div></div> : null}
      {isReportConfirmOpen ? <div role="dialog" aria-modal="true" aria-labelledby="reference-report-confirm-title" className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4"><div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#171717] p-5 shadow-2xl"><h2 id="reference-report-confirm-title" className="font-16-bd text-white">리포트를 만들까요?</h2><p className="mt-3 font-13-rg text-white/75">레퍼런스 분석을 한눈에 볼 수 있는 PDF 리포트를 준비해드릴게요.</p><p className="mt-2 font-13-md text-highlight">진행하면 100 크레딧이 차감됩니다.</p><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setIsReportConfirmOpen(false)} disabled={reportUnlockState === 'unlocking'} className="rounded-lg px-4 py-2 font-13-md text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-wait disabled:opacity-60">취소</button><button type="button" onClick={() => void startReportGeneration()} disabled={reportUnlockState === 'unlocking'} className="rounded-lg bg-highlight px-4 py-2 font-13-bd text-black transition-colors hover:bg-white disabled:cursor-wait disabled:opacity-60">{reportUnlockState === 'unlocking' ? '처리 중…' : '만들기'}</button></div></div></div> : null}
      <div className={`fixed inset-0 z-[70] flex items-center justify-center p-4 transition ${activePanel ? 'pointer-events-auto bg-black/50 opacity-100' : 'pointer-events-none bg-transparent opacity-0'}`} aria-hidden={!activePanel}>
        <button type="button" tabIndex={activePanel ? 0 : -1} aria-label="작업 패널 닫기" onClick={closePanel} disabled={isReportBusy} className="absolute inset-0 cursor-default disabled:cursor-wait" />
        <aside role="dialog" aria-modal="true" aria-label="레퍼런스 리포트 생성하기" className="relative w-full max-w-[420px] space-y-3 rounded-2xl border border-white/10 bg-[#171717] p-5 shadow-2xl">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-15-bd text-white">레퍼런스 리포트 생성하기</h2>
            <button type="button" tabIndex={activePanel ? 0 : -1} aria-label="레퍼런스 리포트 생성하기 모달 닫기" onClick={closePanel} disabled={isReportBusy} className="inline-flex size-9 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-wait disabled:opacity-50"><X aria-hidden size={18} /></button>
          </div>
          {activePanel === 'report' ? <ReportPanel state={reportState} message={reportMessage} objectUrl={reportObjectUrl} /> : null}
        </aside>
      </div>
      {isPromptOpen && promptText ? <div role="dialog" aria-modal="true" aria-labelledby="reference-prompt-dialog-title" className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4"><div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#171717] p-5 shadow-2xl"><div className="flex items-center justify-between gap-4"><h2 id="reference-prompt-dialog-title" className="font-16-bd text-white">프롬프트 만들기</h2><button type="button" aria-label="프롬프트 만들기 모달 닫기" onClick={() => setIsPromptOpen(false)} className="inline-flex size-9 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white"><X aria-hidden size={18} /></button></div><div><PromptPanel promptText={promptText} isAgentPickerOpen={isAgentPickerOpen} onCloseAgentPicker={() => setIsAgentPickerOpen(false)} onCopy={copyPrompt} /></div></div></div> : null}
    </>
  )
}

function getArtifactUnlockErrorMessage(error: unknown, label: string): string {
  const serviceError = error instanceof ServiceResponseError ? error : null
  const status = serviceError?.status ?? null
  const body = serviceError?.body ?? (error instanceof Error ? error.message : '')

  if (status === 409 && body.includes('P007')) return '현재 상태를 확인하고 있어요. 크레딧과 분석 결과를 새로 확인한 뒤 다시 진행해주세요.'
  if (status === 500 && body.includes('C500')) return '일시적인 문제가 발생했습니다. 상태를 새로 확인한 뒤 다시 시도하거나 문의해주세요.'
  if (status === 402 || body.includes('U003')) return '크레딧이 부족해 이 결과를 사용할 수 없습니다.'
  if (status === 404) return `${label}을 사용할 수 있는 분석을 찾지 못했습니다.`
  if (status === 409 && body.includes('P004')) return '같은 요청이 이미 처리되었습니다. 잠시 후 다시 시도해주세요.'
  if (status === 409) return `${label}을 현재 사용할 수 없습니다.`
  if (status === 400) return `${label} 요청을 확인해주세요.`
  return `${label}을 준비하지 못했습니다. 잠시 후 다시 시도해주세요.`
}

function requiresArtifactRecovery(error: unknown): boolean {
  const serviceError = error instanceof ServiceResponseError ? error : null
  const body = serviceError?.body ?? (error instanceof Error ? error.message : '')
  return (serviceError?.status === 409 && body.includes('P007'))
    || (serviceError?.status === 500 && body.includes('C500'))
}

function ActionIcon({ label, description, credit, icon, onClick, buttonRef, disabled = false }: { label: string; description: string; credit?: string; icon: ReactNode; onClick: () => void; buttonRef?: RefObject<HTMLButtonElement | null>; disabled?: boolean }) {
  return <div className="group relative"><button ref={buttonRef} type="button" aria-label={label} onClick={onClick} disabled={disabled} className="flex size-11 items-center justify-center rounded-lg text-white/75 transition-colors hover:bg-white/10 hover:text-highlight disabled:cursor-wait disabled:opacity-60">{icon}</button><div role="tooltip" className="pointer-events-none absolute right-full top-1/2 mr-3 w-64 -translate-y-1/2 rounded-xl border border-white/10 bg-[#202020] p-3 opacity-0 shadow-xl transition-opacity group-hover:opacity-100"><p className="font-13-bd text-white">{label}</p><p className="mt-1 font-12-rg text-white/60">{description}</p>{credit ? <p className="mt-2 font-12-md text-highlight">{credit}</p> : null}</div></div>
}

function ReportPanel({ state, message, objectUrl }: { state: ReportPanelState; message: string | null; objectUrl: string | null }) {
  if (state === 'unlocking') {
    return <p role="status" aria-live="polite" className="font-13-rg text-white/70">리포트를 준비하고 있어요…</p>
  }

  if (state === 'generating') {
    return <p role="status" aria-live="polite" className="font-13-rg text-white/70">레퍼런스 리포트 PDF를 만드는 중입니다…</p>
  }

  if (state === 'ready' && objectUrl) {
    return <><p role="status" aria-live="polite" className="font-13-rg text-white/70">{message ?? '레퍼런스 리포트 PDF가 준비되었습니다.'}</p><a href={objectUrl} download="reference-report.pdf" className="block w-full rounded-lg bg-highlight px-3 py-3 text-center font-13-bd text-black transition-colors hover:bg-white">PDF 다운로드</a></>
  }

  return message ? <p role="alert" aria-live="assertive" className="font-13-rg text-red-200">{message}</p> : null
}

function ClaudeMark() {
  return <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="#D97757" strokeLinecap="round" strokeWidth="3"><path d="M12 12V3M12 12l6.4-6.4M12 12h9M12 12l6.4 6.4M12 12v9M12 12l-6.4 6.4M12 12H3M12 12 5.6 5.6" /></svg>
}

function PromptPanel({ promptText, isAgentPickerOpen, onCloseAgentPicker, onCopy }: { promptText: string; isAgentPickerOpen: boolean; onCloseAgentPicker: () => void; onCopy: () => void }) {
  return <>
    <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-xl bg-black/20 p-4 font-12-rg leading-relaxed text-white/80">{promptText}</pre>
    <div className="relative">
      <div className={`pointer-events-none absolute inset-x-0 bottom-full mb-2 origin-bottom transition-all duration-200 ${isAgentPickerOpen ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}>
        <div className={`relative rounded-xl border border-white/10 bg-[#202020] p-3 shadow-xl ${isAgentPickerOpen ? 'pointer-events-auto' : ''}`}>
          <button type="button" aria-label="AI 서비스 선택 닫기" onClick={onCloseAgentPicker} className="absolute right-2 top-2 inline-flex size-7 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"><X aria-hidden size={16} /></button>
          <p className="pr-7 font-12-rg text-white/70">복사한 프롬프트를 내 에이전트에 붙여넣어 보세요.</p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <a href="https://chatgpt.com/" target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 font-12-md text-white transition-colors hover:bg-white hover:text-black"><span aria-hidden className="size-4 bg-contain bg-center bg-no-repeat" style={{ backgroundImage: "url('https://chatgpt.com/favicon.ico')" }} />ChatGPT</a>
            <a href="https://claude.ai/new" target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 font-12-md text-white transition-colors hover:bg-white hover:text-black"><ClaudeMark />Claude</a>
            <a href="https://gemini.google.com/app" target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 font-12-md text-white transition-colors hover:bg-white hover:text-black"><span aria-hidden className="size-4 bg-contain bg-center bg-no-repeat" style={{ backgroundImage: "url('https://www.google.com/s2/favicons?domain=gemini.google.com&sz=64')" }} />Gemini</a>
            <a href="https://grok.com/" target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 font-12-md text-white transition-colors hover:bg-white hover:text-black"><span aria-hidden className="size-4 bg-contain bg-center bg-no-repeat" style={{ backgroundImage: "url('https://www.google.com/s2/favicons?domain=grok.com&sz=64')" }} />Grok</a>
          </div>
        </div>
      </div>
      <button type="button" onClick={onCopy} className={`w-full rounded-xl px-4 py-3 font-13-bd transition-colors ${isAgentPickerOpen ? 'bg-white text-black' : 'bg-highlight text-black hover:bg-white'}`}>{isAgentPickerOpen ? '복사 완료' : '복사하기'}</button>
    </div>
  </>
}
