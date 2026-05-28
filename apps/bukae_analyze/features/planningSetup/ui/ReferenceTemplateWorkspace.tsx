'use client'

import { Fragment, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { Plus, RefreshCw } from 'lucide-react'
import type { ReferenceTemplateSlot } from '@/lib/types/domain'
import type { ReferenceTemplateDraft } from '@/lib/storage/referenceTemplateStorage'

const SLOT_PLACEHOLDER_PATTERN = /(\[[^\[\]\n]{1,24}\])/g

function renderFrameworkBody(body: string) {
  return body.split(SLOT_PLACEHOLDER_PATTERN).map((part, index) => {
    const isPlaceholder = SLOT_PLACEHOLDER_PATTERN.test(part)
    SLOT_PLACEHOLDER_PATTERN.lastIndex = 0

    if (!isPlaceholder) {
      return <Fragment key={`${part}-${index}`}>{part}</Fragment>
    }

    return (
      <span
        key={`${part}-${index}`}
        className="mx-0.5 inline-flex translate-y-[-1px] rounded-md border border-highlight/35 bg-highlight/14 px-1.5 py-0.5 font-15-md leading-5 text-highlight"
      >
        {part}
      </span>
    )
  })
}

function SlotInput({
  slot,
  value,
  onChange,
}: {
  slot: ReferenceTemplateSlot
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="block rounded-lg border border-white/10 bg-white/8 p-4">
      <span className="font-16-md text-white">{slot.label}</span>
      {slot.originalText ? (
        <span className="mt-1 block font-14-rg leading-5 text-white/45">
          원문: {slot.originalText}
        </span>
      ) : null}
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={slot.guide || '변경할 내용을 입력해주세요.'}
        rows={3}
        className="mt-3 w-full resize-none rounded-lg border border-white/15 bg-black/20 px-4 py-3 font-16-rg leading-6 text-white outline-none placeholder:text-white/35 focus:border-highlight/60"
      />
    </label>
  )
}

export function ReferenceTemplateWorkspace({
  draft,
  errorMessage,
  isLoading = false,
  onRetry,
  onAddCustomSlot,
  onSlotValueChange,
}: {
  draft: ReferenceTemplateDraft | null
  errorMessage: string | null
  isLoading?: boolean
  onRetry: () => void
  onAddCustomSlot: (selectedText: string) => void
  onSlotValueChange: (slotId: string, value: string) => void
}) {
  const [selectedText, setSelectedText] = useState('')
  const [selectionPosition, setSelectionPosition] = useState<{ x: number; y: number } | null>(null)
  const framework = draft?.result?.displayFramework ?? []
  const slots = [
    ...(draft?.aiSlots ?? []),
    ...(draft?.customSlots ?? []),
  ]
  const hasFramework = framework.length > 0

  function captureSelection(event: ReactMouseEvent<HTMLDivElement>) {
    const selection = window.getSelection()?.toString().trim() ?? ''
    setSelectedText(selection)
    setSelectionPosition(selection ? { x: event.clientX, y: event.clientY } : null)
  }

  function addSelectedTextAsSlot() {
    if (!selectedText) return

    onAddCustomSlot(selectedText)
    setSelectedText('')
    setSelectionPosition(null)
    window.getSelection()?.removeAllRanges()
  }

  return (
    <section className="mx-6 mb-16">
      {errorMessage ? (
        <div
          role="alert"
          className="mb-5 flex items-center justify-between gap-4 rounded-lg border border-highlight/30 bg-white/8 px-5 py-4"
        >
          <p className="font-16-rg leading-6 text-highlight">{errorMessage}</p>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-white/12 px-4 py-2 font-14-md text-white hover:bg-white/18"
          >
            <RefreshCw className="size-4" strokeWidth={1.8} aria-hidden />
            다시 시도
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 xl:h-[calc(100vh-260px)] xl:min-h-[560px] xl:grid-cols-[minmax(320px,0.85fr)_minmax(420px,1.15fr)]">
        <div className="flex min-h-0 flex-col rounded-lg border border-white/12 bg-white/6 p-5">
          <div className="mb-5 shrink-0">
            <p className="font-16-md text-highlight">가변영역 입력</p>
            <h2 className="mt-1 font-24-md text-white">바꿀 부분만 채워주세요</h2>
          </div>

          <div className="min-h-0 space-y-4 overflow-y-auto pr-1">
            {isLoading ? (
              <ReferenceTemplateLoadingState />
            ) : slots.length > 0 ? slots.map((slot) => (
              <SlotInput
                key={slot.slotId}
                slot={slot}
                value={draft?.slotValues[slot.slotId] ?? ''}
                onChange={(value) => onSlotValueChange(slot.slotId, value)}
              />
            )) : (
              <div className="rounded-lg border border-dashed border-white/15 px-5 py-8 text-center">
                <p className="font-16-md text-white">아직 추출된 가변영역이 없습니다.</p>
                <p className="mt-2 font-14-rg leading-5 text-white/50">
                  템플릿 준비가 완료되면 AI 슬롯이 표시됩니다. 오른쪽 문장을 드래그해 직접 슬롯을 추가할 수도 있습니다.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="flex min-h-0 flex-col rounded-lg border border-white/12 bg-white/6 p-5">
          <div className="mb-5 shrink-0">
            <div>
              <p className="font-16-md text-highlight">자막과 씬 프레임워크</p>
              <h2 className="mt-1 font-24-md text-white">선택한 문장을 가변영역으로 추가</h2>
            </div>
          </div>

          <div
            onMouseUp={captureSelection}
            className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1"
          >
            {isLoading ? (
              <ReferenceTemplateLoadingState />
            ) : hasFramework ? framework.map((block) => (
              <article key={block.blockId} className="rounded-lg bg-black/20 p-4">
                <h3 className="font-18-md text-white">{block.title}</h3>
                <p className="mt-3 whitespace-pre-wrap font-16-rg leading-7 text-white/72">
                  {renderFrameworkBody(block.body)}
                </p>
              </article>
            )) : (
              <div className="rounded-lg border border-dashed border-white/15 px-5 py-10 text-center">
                <p className="font-16-md text-white">표시할 프레임워크가 아직 없습니다.</p>
                <p className="mt-2 font-14-rg leading-5 text-white/50">
                  백엔드 preparation이 완료되면 자막 흐름과 씬 구성이 여기에 표시됩니다.
                </p>
              </div>
            )}
          </div>

          {selectedText && selectionPosition ? (
            <button
              type="button"
              onClick={addSelectedTextAsSlot}
              className="fixed z-50 inline-flex -translate-x-1/2 translate-y-3 items-center gap-2 rounded-lg border border-highlight/50 bg-black/90 px-4 py-2 font-14-md text-highlight shadow-[0_10px_34px_rgba(0,0,0,0.42)] backdrop-blur transition-colors hover:bg-highlight/14"
              style={{
                left: selectionPosition.x,
                top: selectionPosition.y,
              }}
            >
              <Plus className="size-4" strokeWidth={1.8} aria-hidden />
              가변영역으로 추가
            </button>
          ) : null}
        </div>
      </div>
    </section>
  )
}

function ReferenceTemplateLoadingState() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="rounded-lg border border-white/10 bg-white/8 p-4"
        >
          <div className="h-4 w-24 animate-pulse rounded bg-white/16" />
          <div className="mt-4 h-3 w-full animate-pulse rounded bg-white/10" />
          <div className="mt-2 h-3 w-5/6 animate-pulse rounded bg-white/10" />
          <div className="mt-2 h-3 w-2/3 animate-pulse rounded bg-white/10" />
        </div>
      ))}
    </div>
  )
}
