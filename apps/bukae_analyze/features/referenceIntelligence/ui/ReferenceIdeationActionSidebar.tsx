'use client'

import { useId, type RefObject } from 'react'
import { ClipboardPenLine, FileText, Plus } from 'lucide-react'

export function ReferenceIdeationActionSidebar({
  onOpenSubmissionModal,
  submissionTriggerRef,
}: {
  onOpenSubmissionModal: () => void
  submissionTriggerRef: RefObject<HTMLButtonElement | null>
}) {
  const tooltipId = useId()
  const actions = [
    { label: '추가 레퍼런스 분석하기', description: '새 레퍼런스 영상을 분석합니다.', Icon: Plus, pending: false },
    { label: '프롬프트 만들기', description: '레퍼런스 기획 프롬프트는 준비 중입니다.', Icon: ClipboardPenLine, pending: true },
    { label: '레퍼런스 리포트 생성하기', description: '레퍼런스 기획 PDF는 준비 중입니다.', Icon: FileText, pending: true },
  ]

  return (
    <div role="group" aria-label="레퍼런스 기획 작업" className="fixed right-0 top-1/2 z-[60] flex -translate-y-1/2 flex-col gap-2 rounded-l-xl border border-r-0 border-white/15 bg-[#171717] p-2 shadow-xl">
      {actions.map(({ label, description, Icon, pending }, index) => (
        <div key={label} className="group relative">
          <button
            ref={pending ? undefined : submissionTriggerRef}
            type="button"
            aria-label={label}
            aria-describedby={`${tooltipId}-${index}`}
            aria-disabled={pending || undefined}
            onClick={pending ? undefined : onOpenSubmissionModal}
            className="flex size-11 items-center justify-center rounded-lg text-white/75 transition-colors hover:bg-white/10 hover:text-highlight focus-visible:outline-2 focus-visible:outline-highlight aria-disabled:cursor-not-allowed aria-disabled:opacity-40"
          >
            <Icon aria-hidden size={20} />
          </button>
          <div id={`${tooltipId}-${index}`} role="tooltip" className="pointer-events-none absolute right-full top-1/2 mr-3 w-64 -translate-y-1/2 rounded-xl border border-white/10 bg-[#202020] p-3 opacity-0 shadow-xl transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
            <p className="font-13-bd text-white">{label}</p>
            <p className="mt-1 font-12-rg text-white/60">{description}</p>
          </div>
        </div>
      ))}
    </div>
  )
}
