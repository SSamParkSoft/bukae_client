'use client'

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ClipboardPenLine, FileText, LockKeyhole, Plus, X } from 'lucide-react'
import { ServiceResponseError } from '@/lib/services/apiError'
import { resolveAppError } from '@/lib/errors/appError'
import { ProFeatureDialog } from '@/features/plan/ui/ProFeatureDialog'
import { useReferenceArtifact as recordReferenceArtifactUse } from '@/lib/services/referenceIntelligence'
import { getReferencePlanningGuide } from '@/lib/services/referencePlanningGuide'
import { invalidateUserPlan } from '@/lib/services/planQuery'
import { useUserPlan } from '@/features/plan/hooks/useUserPlan'
import type { ReferenceArtifactType } from '@/lib/types/api/referenceIntelligence'
import { buildInteractiveReferencePrompt, copyPromptText, type ReferencePromptProjection } from '../lib/prompt'
import { validateReferenceReportInput, type ReferenceReportInput } from '../lib/referenceReport'
import { ReferencePromptPanel } from './ReferencePromptPanel'

type Panel = 'report' | null
type ReportPanelState = 'idle' | 'authorizing' | 'generating' | 'ready' | 'error'
type ArtifactUseState = 'idle' | 'using' | 'error'

export interface ReferenceActionSidebarProps {
  referenceAnalysisId: string
  promptAvailable: boolean
  reportAvailable: boolean
  onResourceRefresh: () => Promise<unknown>
  reportInput: ReferenceReportInput
  projection: ReferencePromptProjection
  onOpenSubmissionModal: () => void
  submissionTriggerRef: RefObject<HTMLButtonElement | null>
}

export function ReferenceActionSidebar(props: ReferenceActionSidebarProps) {
  // An analysis switch owns a fresh action session; old requests cannot revive its modal or clipboard.
  return <ReferenceActionSidebarSession key={props.referenceAnalysisId} {...props} />
}

function ReferenceActionSidebarSession({
  referenceAnalysisId,
  promptAvailable,
  reportAvailable,
  onResourceRefresh,
  reportInput,
  projection,
  onOpenSubmissionModal,
  submissionTriggerRef,
}: ReferenceActionSidebarProps) {
  const queryClient = useQueryClient()
  const userPlan = useUserPlan().data
  const recoveryPending = userPlan?.membershipState === 'RECOVERY_PENDING'
  const promptTriggerRef = useRef<HTMLButtonElement>(null)
  const reportTriggerRef = useRef<HTMLButtonElement>(null)
  const [activePanel, setActivePanel] = useState<Panel>(null)
  const [isPromptConfirmOpen, setIsPromptConfirmOpen] = useState(false)
  const [isReportConfirmOpen, setIsReportConfirmOpen] = useState(false)
  const [isPromptOpen, setIsPromptOpen] = useState(false)
  const [promptLoadState, setPromptLoadState] = useState<'idle' | 'loading' | 'error'>('idle')
  const promptRequestRef = useRef(0)
  const [promptText, setPromptText] = useState<string | null>(null)
  const [isAgentPickerOpen, setIsAgentPickerOpen] = useState(false)
  const [reportState, setReportState] = useState<ReportPanelState>('idle')
  const [reportMessage, setReportMessage] = useState<string | null>(null)
  const [promptUseState, setPromptUseState] = useState<ArtifactUseState>('idle')
  const [reportUseState, setReportUseState] = useState<ArtifactUseState>('idle')
  const [promptUseMessage, setPromptUseMessage] = useState<string | null>(null)
  const [promptPlanRequired, setPromptPlanRequired] = useState(false)
  const [promptPlanTitle, setPromptPlanTitle] = useState('Pro 구독이 필요한 기능이에요')
  const [reportPlanTitle, setReportPlanTitle] = useState('Pro 구독이 필요한 기능이에요')
  const [promptRecoveryPending, setPromptRecoveryPending] = useState(false)
  const [reportPlanRequired, setReportPlanRequired] = useState(false)
  const [reportObjectUrl, setReportObjectUrl] = useState<string | null>(null)
  const currentReferenceAnalysisIdRef = useRef(referenceAnalysisId)
  const isMountedRef = useRef(true)
  const reportObjectUrlRef = useRef<string | null>(null)
  const previewWindowRef = useRef<Window | null>(null)
  const isGeneratingRef = useRef(false)
  const actionKeysRef = useRef<Partial<Record<ReferenceArtifactType, string>>>({})

  const recordArtifactUse = async (
    artifactType: ReferenceArtifactType,
    state: ArtifactUseState,
    setState: (state: ArtifactUseState) => void,
    setMessage: (message: string | null) => void,
    setPlanRequired: (planRequired: boolean) => void,
    label: string
  ): Promise<boolean> => {
    if (state === 'using') return false

    setState('using')
    setMessage(null)
    setPlanRequired(false)

    try {
      const idempotencyKey = actionKeysRef.current[artifactType] ?? crypto.randomUUID()
      actionKeysRef.current[artifactType] = idempotencyKey
      const result = await recordReferenceArtifactUse(referenceAnalysisId, artifactType, idempotencyKey)
      if (!isMountedRef.current || currentReferenceAnalysisIdRef.current !== referenceAnalysisId) return false

      if (
        result.referenceAnalysisId !== referenceAnalysisId ||
        result.artifactType !== artifactType ||
        !result.allowed
      ) {
        throw new Error('The artifact use response did not allow the requested action.')
      }

      setState('idle')
      await Promise.all([invalidateUserPlan(queryClient), onResourceRefresh()])
      return true
    } catch (error) {
      if (!isMountedRef.current || currentReferenceAnalysisIdRef.current !== referenceAnalysisId) return false
      const resolved = resolveAppError(error, 'unknown')
      setPlanRequired(['beta_trial_exhausted', 'pro_subscription_required'].includes(resolved.kind))
      if (artifactType === 'PROMPT') setPromptPlanTitle(resolved.title)
      else setReportPlanTitle(resolved.title)
      setState('error')
      setMessage(getArtifactUseErrorMessage(error, label))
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

  // Reset before rendering so restoring access cannot reveal an earlier prompt session.
  const [previousPromptAvailable, setPreviousPromptAvailable] = useState(promptAvailable)
  if (previousPromptAvailable !== promptAvailable) {
    setPreviousPromptAvailable(promptAvailable)
    setIsPromptOpen(false)
    setPromptText(null)
  }

  useEffect(() => {
    // Policy changes invalidate in-flight guide responses even if the analysis id stays the same.
    return () => { promptRequestRef.current += 1 }
  }, [promptAvailable])

  const closePrompt = () => {
    promptRequestRef.current += 1
    setIsPromptOpen(false)
  }

  const openPrompt = async () => {
    if (!promptAvailable) return
    const request = ++promptRequestRef.current
    setPromptText(null)
    setPromptUseMessage(null)
    setPromptPlanRequired(false)
    setPromptLoadState('loading')
    setIsPromptConfirmOpen(false)
    setIsAgentPickerOpen(false)
    setIsPromptOpen(true)
    try {
      const guide = await getReferencePlanningGuide(referenceAnalysisId)
      if (!isMountedRef.current || request !== promptRequestRef.current) return
      setPromptText(buildInteractiveReferencePrompt(projection, guide.instructions))
      setPromptLoadState('idle')
    } catch (error) {
      if (!isMountedRef.current || request !== promptRequestRef.current) return
      const resolved = resolveAppError(error, 'unknown')
      setPromptPlanRequired(['beta_trial_exhausted', 'pro_subscription_required'].includes(resolved.kind))
      setPromptPlanTitle(resolved.title)
      setPromptUseMessage(getArtifactUseErrorMessage(error, '기획 지침'))
      setPromptLoadState('error')
    }
  }

  const copyPrompt = async () => {
    if (!promptAvailable || !promptText || promptLoadState !== 'idle') return
    const request = promptRequestRef.current
    const allowed = await recordArtifactUse('PROMPT', promptUseState, setPromptUseState, setPromptUseMessage, setPromptPlanRequired, '프롬프트')
    if (!allowed || !isMountedRef.current || request !== promptRequestRef.current) return
    const copied = await copyPromptText(promptText).catch(() => false)
    if (!isMountedRef.current || request !== promptRequestRef.current) return
    if (copied) {
      actionKeysRef.current.PROMPT = undefined
      setIsAgentPickerOpen(true)
    } else {
      setPromptUseState('error')
      setPromptUseMessage('복사하지 못했습니다. 프롬프트를 직접 선택해 복사해주세요.')
    }
  }

  const startReportGeneration = async () => {
    if (isGeneratingRef.current) return

    setIsReportConfirmOpen(false)
    setActivePanel('report')
    setReportMessage(null)
    setReportPlanRequired(false)
    setReportState('authorizing')
    const validation = validateReferenceReportInput(reportInput)
    if (!validation.ok) {
      setReportState('error')
      setReportMessage(validation.message)
      return
    }

    releaseReportObjectUrl()
    closePreviewWindow()
    const allowed = await recordArtifactUse('REPORT', reportUseState, setReportUseState, setReportMessage, setReportPlanRequired, '레퍼런스 리포트')
    if (!allowed || !isMountedRef.current || currentReferenceAnalysisIdRef.current !== referenceAnalysisId) {
      closePreviewWindow()
      if (isMountedRef.current && currentReferenceAnalysisIdRef.current === referenceAnalysisId) setReportState('error')
      return
    }

    isGeneratingRef.current = true
    setReportState('generating')

    try {
      const { createReferenceReportBlob } = await import('../lib/referenceReportPdf')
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
      actionKeysRef.current.REPORT = undefined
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
      setReportMessage(error instanceof Error && error.name === 'ReferenceReportError' ? error.message : '레퍼런스 리포트를 만들지 못했습니다.')
    } finally {
      isGeneratingRef.current = false
    }
  }

  const closePanel = () => {
    if (reportState === 'authorizing' || reportState === 'generating') return
    setActivePanel(null)
  }

  const openPromptConfirm = () => {
    setPromptPlanRequired(!recoveryPending)
    setPromptPlanTitle('Pro 구독이 필요한 기능이에요')
    setPromptRecoveryPending(recoveryPending)
    setPromptUseMessage(null)
    setIsPromptConfirmOpen(true)
  }

  const isReportBusy = reportState === 'authorizing' || reportState === 'generating'

  return (
    <>
      <div className="fixed right-0 top-1/2 z-[60] flex -translate-y-1/2 flex-col gap-2 rounded-l-xl border border-r-0 border-white/15 bg-[#171717] p-2 shadow-xl">
        <ActionIcon label="레퍼런스 분석" description="새 레퍼런스 영상을 분석합니다." icon={<Plus aria-hidden size={20} />} onClick={onOpenSubmissionModal} buttonRef={submissionTriggerRef} />
        <ActionIcon label="프롬프트 만들기" description={promptAvailable ? '프롬프트를 확인하고 복사합니다.' : 'Pro 요금제에서 프롬프트를 만들 수 있습니다.'} locked={!promptAvailable} icon={<ClipboardPenLine aria-hidden size={20} />} onClick={() => promptAvailable ? void openPrompt() : openPromptConfirm()} buttonRef={promptTriggerRef} disabled={promptUseState === 'using' || (isPromptOpen && promptLoadState === 'loading')} />
        <ActionIcon label="레퍼런스 리포트 생성하기" description={reportAvailable ? 'PDF를 생성하고 다운로드합니다.' : recoveryPending ? '요금제 상태를 확인하고 있습니다.' : 'Pro 요금제에서 PDF를 만들 수 있습니다.'} locked={!reportAvailable} icon={<FileText aria-hidden size={20} />} onClick={() => { if (reportAvailable) void startReportGeneration(); else { setReportPlanTitle('Pro 구독이 필요한 기능이에요'); setIsReportConfirmOpen(true) } }} buttonRef={reportTriggerRef} disabled={isReportBusy || reportUseState === 'using'} />
      </div>
      {promptUseMessage && !promptPlanRequired && !isPromptOpen ? <p role="alert" className="fixed right-3 top-3 z-[80] max-w-[280px] rounded-lg border border-red-400/30 bg-red-500/10 p-3 font-12-md text-red-100">{promptUseMessage}</p> : null}
      <ProFeatureDialog open={(isPromptConfirmOpen && !promptRecoveryPending) || promptPlanRequired} title={promptPlanTitle} onClose={() => { setIsPromptConfirmOpen(false); setPromptPlanRequired(false); setIsPromptOpen(false) }} returnFocusRef={promptTriggerRef} />
      {isPromptConfirmOpen && promptRecoveryPending ? <div role="dialog" aria-modal="true" aria-labelledby="reference-prompt-confirm-title" className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4"><div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#171717] p-5 shadow-2xl"><h2 id="reference-prompt-confirm-title" className="font-16-bd text-white">프롬프트 만들기</h2><p className="mt-3 font-13-rg text-white/75">요금제 상태를 확인하고 있습니다. 결제 처리가 끝난 뒤 다시 시도해 주세요.</p><div className="mt-5 flex justify-end"><button type="button" onClick={() => setIsPromptConfirmOpen(false)} className="rounded-lg px-4 py-2 font-13-md text-white/70 transition-colors hover:bg-white/10 hover:text-white">닫기</button></div></div></div> : null}
      <ProFeatureDialog open={(isReportConfirmOpen && !recoveryPending) || reportPlanRequired} title={reportPlanTitle} onClose={() => { setIsReportConfirmOpen(false); setReportPlanRequired(false); setActivePanel(null) }} returnFocusRef={reportTriggerRef} />
      {isReportConfirmOpen && recoveryPending ? <div role="dialog" aria-modal="true" aria-labelledby="reference-report-confirm-title" className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4"><div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#171717] p-5 shadow-2xl"><h2 id="reference-report-confirm-title" className="font-16-bd text-white">요금제 상태를 확인하고 있습니다</h2><p className="mt-3 font-13-rg text-white/75">결제 처리가 끝난 뒤 다시 시도해 주세요.</p><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setIsReportConfirmOpen(false)} className="rounded-lg px-4 py-2 font-13-md text-white/70 transition-colors hover:bg-white/10 hover:text-white">닫기</button></div></div></div> : null}
      <div className={`fixed inset-0 z-[70] flex items-center justify-center p-4 transition ${activePanel && !reportPlanRequired ? 'pointer-events-auto bg-black/50 opacity-100' : 'pointer-events-none bg-transparent opacity-0'}`} aria-hidden={!activePanel || reportPlanRequired}>
        <button type="button" tabIndex={activePanel && !reportPlanRequired ? 0 : -1} aria-label="작업 패널 닫기" onClick={closePanel} disabled={isReportBusy} className="absolute inset-0 cursor-default disabled:cursor-wait" />
        <aside role="dialog" aria-modal="true" aria-label="레퍼런스 리포트 생성하기" className="relative w-full max-w-[420px] space-y-3 rounded-2xl border border-white/10 bg-[#171717] p-5 shadow-2xl">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-15-bd text-white">레퍼런스 리포트 생성하기</h2>
            <button type="button" tabIndex={activePanel ? 0 : -1} aria-label="레퍼런스 리포트 생성하기 모달 닫기" onClick={closePanel} disabled={isReportBusy} className="inline-flex size-9 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-wait disabled:opacity-50"><X aria-hidden size={18} /></button>
          </div>
          {activePanel === 'report' && !reportPlanRequired ? <ReportPanel state={reportState} message={reportMessage} objectUrl={reportObjectUrl} /> : null}
        </aside>
      </div>
      {isPromptOpen && promptAvailable && !promptPlanRequired ? <div role="dialog" aria-modal="true" aria-labelledby="reference-prompt-dialog-title" className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4"><div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#171717] p-5 shadow-2xl"><div className="flex items-center justify-between gap-4"><h2 id="reference-prompt-dialog-title" className="font-16-bd text-white">프롬프트 만들기</h2><button type="button" aria-label="프롬프트 만들기 모달 닫기" onClick={closePrompt} className="inline-flex size-9 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white"><X aria-hidden size={18} /></button></div><div>{promptLoadState === 'loading' ? <p role="status" className="py-4 font-13-rg text-white/70">기획 지침을 불러오는 중입니다…</p> : promptLoadState === 'error' ? <div className="space-y-3 py-4"><p role="alert" className="font-13-rg text-red-200">{promptUseMessage}</p><button type="button" onClick={() => void openPrompt()} className="rounded-lg bg-highlight px-4 py-2 font-13-bd text-black">다시 시도</button></div> : promptText ? <ReferencePromptPanel promptText={promptText} isAgentPickerOpen={isAgentPickerOpen} onCloseAgentPicker={() => setIsAgentPickerOpen(false)} onCopy={copyPrompt} copyError={promptUseMessage} /> : null}</div></div></div> : null}
    </>
  )
}

function getArtifactUseErrorMessage(error: unknown, label: string): string {
  const serviceError = error instanceof ServiceResponseError ? error : null
  const status = serviceError?.status ?? null
  const resolved = resolveAppError(error, 'unknown')
  if (['beta_trial_exhausted', 'pro_subscription_required', 'plan_access_pending', 'plan_operation_conflict'].includes(resolved.kind)) return resolved.message
  if (status === 404) return `${label}을 사용할 수 있는 분석을 찾지 못했습니다.`
  if (status === 409) return `${label}을 현재 사용할 수 없습니다.`
  if (status === 400) return `${label} 요청을 확인해주세요.`
  return `${label}을 준비하지 못했습니다. 잠시 후 다시 시도해주세요.`
}

function ActionIcon({ label, description, locked = false, icon, onClick, buttonRef, disabled = false }: { label: string; description: string; locked?: boolean; icon: ReactNode; onClick: () => void; buttonRef?: RefObject<HTMLButtonElement | null>; disabled?: boolean }) {
  const tooltipId = useId()
  return <div className="group relative"><button ref={buttonRef} type="button" aria-label={label} aria-describedby={tooltipId} onClick={onClick} disabled={disabled} className="relative flex size-11 items-center justify-center rounded-lg text-white/75 transition-colors hover:bg-white/10 hover:text-highlight focus-visible:outline-2 focus-visible:outline-highlight disabled:cursor-not-allowed disabled:opacity-40">{icon}{locked ? <LockKeyhole aria-hidden size={10} className="absolute bottom-1 right-1" /> : null}</button><div id={tooltipId} role="tooltip" className="pointer-events-none absolute right-full top-1/2 mr-3 w-64 -translate-y-1/2 rounded-xl border border-white/10 bg-[#202020] p-3 opacity-0 shadow-xl transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"><p className="font-13-bd text-white">{label}</p><p className="mt-1 font-12-rg text-white/60">{description}</p></div></div>
}

function ReportPanel({ state, message, objectUrl }: { state: ReportPanelState; message: string | null; objectUrl: string | null }) {
  if (state === 'authorizing') {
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
