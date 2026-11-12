'use client'

import { useId, type RefObject } from 'react'
import { X } from 'lucide-react'
import { ModalPortal } from '@/components/overlay/ModalPortal'
import { ProFeatureDialog } from '@/features/plan/ui/ProFeatureDialog'
import { useDialogFocus } from '@/features/settings/hooks/useDialogFocus'
import type { useReferenceIdeationReport } from '../hooks/useReferenceIdeationReport'

export function ReferenceIdeationReportDialog({ report, triggerRef }: {
  report: ReturnType<typeof useReferenceIdeationReport>
  triggerRef: RefObject<HTMLButtonElement | null>
}) {
  if (report.phase === 'error' && report.planRequired) {
    return <ProFeatureDialog open title={report.planTitle ?? 'Pro 구독이 필요한 기능이에요'} onClose={report.close} returnFocusRef={triggerRef} />
  }

  return <ReferenceIdeationReportContentDialog report={report} triggerRef={triggerRef} />
}

function ReferenceIdeationReportContentDialog({ report, triggerRef }: {
  report: ReturnType<typeof useReferenceIdeationReport>
  triggerRef: RefObject<HTMLButtonElement | null>
}) {
  const titleId = useId()
  const open = report.phase !== 'idle'
  const dialogRef = useDialogFocus({ open, onClose: report.close, returnFocusRef: triggerRef })
  if (!open) return null

  const purchasing = report.phase === 'confirm' || report.phase === 'using'
  const using = report.phase === 'using'
  const busy = using || report.phase === 'generating'

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4">
        <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-busy={busy || report.phase === 'preparing'} className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-white/15 bg-[#171717] p-5 shadow-2xl">
          <div className="flex items-center justify-between gap-4">
            <h2 id={titleId} className="font-16-bd text-white">{purchasing ? '리포트를 만들까요?' : '레퍼런스 기획 리포트'}</h2>
            {!purchasing ? <button type="button" aria-label="리포트 모달 닫기" onClick={report.close} disabled={busy} className="inline-flex size-9 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white disabled:cursor-wait disabled:opacity-60"><X aria-hidden size={18} /></button> : null}
          </div>
          {report.phase === 'preparing' ? <p role="status" className="mt-3 font-13-rg text-white/75">원본 분석과 기획을 확인하고 있어요.</p> : null}
          {purchasing ? <>
            <p className="mt-3 font-13-rg text-white/75">4개 기획과 두 레퍼런스의 요약을 PDF로 정리해드릴게요.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={report.close} disabled={using} className="rounded-lg px-4 py-2 font-13-md text-white/70 hover:bg-white/10 disabled:cursor-wait disabled:opacity-60">취소</button>
              <button type="button" onClick={() => void report.confirm()} disabled={using} className="rounded-lg bg-highlight px-4 py-2 font-13-bd text-black hover:bg-white disabled:cursor-wait disabled:opacity-60">{using ? '처리 중…' : '만들기'}</button>
            </div>
          </> : null}
          {report.phase === 'generating' ? <p role="status" className="mt-3 font-13-rg text-white/75">PDF를 만들고 있어요. 완료되면 미리보기와 다운로드를 이용할 수 있습니다.</p> : null}
          {report.phase === 'error' ? <>
            <p role="alert" className="mt-3 font-13-rg text-red-200">{report.error}</p>
            <div className="mt-5 flex justify-end gap-2">
              {report.retryStep === 'generate' ? <button type="button" onClick={() => window.location.reload()} className="rounded-lg px-4 py-2 font-13-md text-white/70 hover:bg-white/10">새로고침</button> : null}
              <button type="button" onClick={() => void report.retry()} className="rounded-lg bg-white/10 px-4 py-2 font-13-md text-white hover:bg-white/20">다시 시도</button>
            </div>
          </> : null}
          {report.phase === 'ready' && report.objectUrl ? <>
            <p role="status" className="mt-3 font-13-rg text-white/75">PDF가 준비되었습니다. 새 탭이 열리지 않았다면 아래에서 미리보기 또는 다운로드를 눌러주세요.</p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <a href={report.objectUrl} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-white/10 px-4 py-2 font-13-md text-white hover:bg-white/20">PDF 미리보기</a>
              <a href={report.objectUrl} download={report.filename} className="rounded-lg bg-highlight px-4 py-2 font-13-bd text-black hover:bg-white">PDF 다운로드</a>
            </div>
          </> : null}
        </div>
      </div>
    </ModalPortal>
  )
}
