'use client'

import { Fragment, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { FileWarning, Plus } from 'lucide-react'
import { PageErrorState } from '@/components/errors/PageErrorState'
import type { ReferenceTemplateFrameworkBlock, ReferenceTemplateSlot } from '@/lib/types/domain'
import type { ReferenceTemplateDraft } from '@/lib/storage/referenceTemplateStorage'
import {
  buildReferenceTemplatePlaceholderCandidates,
  isReferenceTemplatePlaceholder,
} from '../lib/referenceTemplateFrameworkPlaceholders'

const SLOT_PLACEHOLDER_PATTERN = /(\[[^\[\]\n]{1,24}\])/g
const SCROLL_AREA_CLASSNAME = 'min-h-0 flex-1 space-y-4 overflow-y-scroll pr-2 [scrollbar-color:rgba(255,255,255,0.24)_rgba(255,255,255,0.06)] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-white/20 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-white/6'

function normalizePlaceholderToken(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null

  const innerText = trimmed.replace(/^\[|\]$/g, '').trim()
  if (!innerText) return null

  return `[${innerText}]`
}

function formatNumberedPlaceholder(token: string, occurrence: number, total: number): string {
  if (total <= 1) return token

  const innerText = token.replace(/^\[|\]$/g, '').trim()
  return `[${innerText} ${occurrence}]`
}

function countFrameworkPlaceholders(
  framework: ReferenceTemplateFrameworkBlock[],
  slotPlaceholderCandidates: Set<string>
): Map<string, number> {
  const totals = new Map<string, number>()

  framework.forEach((block) => {
    block.body.split(SLOT_PLACEHOLDER_PATTERN).forEach((part) => {
      if (!isReferenceTemplatePlaceholder(part, slotPlaceholderCandidates)) return
      totals.set(part, (totals.get(part) ?? 0) + 1)
    })
  })

  return totals
}

function getSlotPlaceholderTokens(slot: ReferenceTemplateSlot): string[] {
  return [slot.label, slot.originalText]
    .map(normalizePlaceholderToken)
    .filter((token): token is string => Boolean(token))
}

function filterSlotsForFramework(
  slots: ReferenceTemplateSlot[],
  framework: ReferenceTemplateFrameworkBlock[]
): ReferenceTemplateSlot[] {
  const frameworkText = framework.map((block) => block.body).join('\n')
  if (!frameworkText.trim()) return slots

  const aiMatches = slots.filter((slot) => (
    slot.source === 'custom' ||
    getSlotPlaceholderTokens(slot).some((token) => frameworkText.includes(token))
  ))

  return aiMatches.some((slot) => slot.source === 'ai') ? aiMatches : slots
}

function buildSlotDisplayLabels(slots: ReferenceTemplateSlot[]): Map<string, string> {
  const baseLabels = slots.map((slot) => normalizePlaceholderToken(slot.label) ?? slot.label)
  const totals = baseLabels.reduce((acc, label) => {
    acc.set(label, (acc.get(label) ?? 0) + 1)
    return acc
  }, new Map<string, number>())
  const occurrences = new Map<string, number>()
  const labels = new Map<string, string>()

  slots.forEach((slot, index) => {
    const baseLabel = baseLabels[index] ?? slot.label
    const occurrence = (occurrences.get(baseLabel) ?? 0) + 1
    occurrences.set(baseLabel, occurrence)
    labels.set(slot.slotId, formatNumberedPlaceholder(baseLabel, occurrence, totals.get(baseLabel) ?? 1))
  })

  return labels
}

function renderFrameworkBody(
  body: string,
  slotPlaceholderCandidates: Set<string>,
  placeholderTotals: Map<string, number>,
  placeholderOccurrences: Map<string, number>
) {
  return body.split(SLOT_PLACEHOLDER_PATTERN).map((part, index) => {
    const isPlaceholder = isReferenceTemplatePlaceholder(part, slotPlaceholderCandidates)
    SLOT_PLACEHOLDER_PATTERN.lastIndex = 0

    if (!isPlaceholder) {
      return <Fragment key={`${part}-${index}`}>{part}</Fragment>
    }

    const occurrence = (placeholderOccurrences.get(part) ?? 0) + 1
    placeholderOccurrences.set(part, occurrence)
    const displayToken = formatNumberedPlaceholder(part, occurrence, placeholderTotals.get(part) ?? 1)

    return (
      <span
        key={`${part}-${index}-${occurrence}`}
        className="mx-0.5 inline-flex translate-y-[-1px] rounded-md border border-highlight/35 bg-highlight/14 px-1.5 py-0.5 font-15-md leading-5 text-highlight"
      >
        {displayToken}
      </span>
    )
  })
}

function SlotInput({
  slot,
  displayLabel,
  value,
  onChange,
}: {
  slot: ReferenceTemplateSlot
  displayLabel: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="block rounded-lg border border-white/10 bg-white/8 p-4">
      <span className="font-16-md text-white">{displayLabel}</span>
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
  feedbackUrl,
  onStartOver,
  onAddCustomSlot,
  onSlotValueChange,
}: {
  draft: ReferenceTemplateDraft | null
  errorMessage: string | null
  isLoading?: boolean
  feedbackUrl: string | null
  onStartOver: () => void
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
  const visibleSlots = filterSlotsForFramework(slots, framework)
  const hasFramework = framework.length > 0
  const isFailed = draft?.selectedCreationMode === 'reference_template' && draft.status === 'failed'
  const slotPlaceholderCandidates = buildReferenceTemplatePlaceholderCandidates(visibleSlots)
  const placeholderTotals = countFrameworkPlaceholders(framework, slotPlaceholderCandidates)
  const placeholderOccurrences = new Map<string, number>()
  const slotDisplayLabels = buildSlotDisplayLabels(visibleSlots)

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
      {isFailed ? (
        <PageErrorState
          title="레퍼런스 템플릿을 준비하지 못했어요"
          description={errorMessage ?? '서버에서 내부 재시도 후에도 준비 작업이 실패했습니다.'}
          detail="처음부터 다시 시작하거나 같은 문제가 반복되면 버그를 신고해주세요."
          icon={FileWarning}
          className="min-h-[520px] rounded-lg border border-white/12 bg-white/6"
          actions={[
            { label: '처음부터 다시 시작', onClick: onStartOver },
            ...(feedbackUrl
              ? [{ label: '버그 신고하기', href: feedbackUrl, external: true, variant: 'secondary' as const }]
              : []),
          ]}
        />
      ) : null}

      {isFailed ? null : (
        <div className="grid grid-cols-1 gap-5 xl:h-[calc(100vh-260px)] xl:min-h-[560px] xl:grid-cols-[minmax(420px,1.15fr)_minmax(320px,0.85fr)]">
        <div className="flex min-h-0 flex-col rounded-lg border border-white/12 bg-white/6 p-5">
          <div className="mb-5 shrink-0">
            <div>
              <p className="font-16-md text-highlight">스크립트 프레임워크</p>
              <h2 className="mt-1 font-24-md text-white">선택한 문장을 바꿀 항목으로 추가</h2>
            </div>
          </div>

          <div
            onMouseUp={captureSelection}
            className={SCROLL_AREA_CLASSNAME}
          >
            {isLoading ? (
              <ReferenceTemplateLoadingState />
            ) : hasFramework ? framework.map((block) => (
              <article key={block.blockId} className="rounded-lg bg-black/20 p-4">
                <h3 className="font-18-md text-white">{block.title}</h3>
                <p className="mt-3 whitespace-pre-wrap font-16-rg leading-7 text-white/72">
                  {renderFrameworkBody(
                    block.body,
                    slotPlaceholderCandidates,
                    placeholderTotals,
                    placeholderOccurrences
                  )}
                </p>
              </article>
            )) : (
              <div className="rounded-lg border border-dashed border-white/15 px-5 py-10 text-center">
                <p className="font-16-md text-white">표시할 프레임워크가 아직 없습니다.</p>
                <p className="mt-2 font-14-rg leading-5 text-white/50">
                  백엔드 preparation이 완료되면 스크립트 흐름과 씬 구성이 여기에 표시됩니다.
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
              바꿀 항목으로 추가
            </button>
          ) : null}
        </div>

        <div className="flex min-h-0 flex-col rounded-lg border border-white/12 bg-white/6 p-5">
          <div className="mb-5 shrink-0">
            <p className="font-16-md text-highlight">바꿀 항목 입력</p>
            <h2 className="mt-1 font-24-md text-white">제작할 영상에 맞게 변경이 필요해요</h2>
          </div>

          <div className={SCROLL_AREA_CLASSNAME}>
            {isLoading ? (
              <ReferenceTemplateLoadingState />
            ) : visibleSlots.length > 0 ? visibleSlots.map((slot) => (
              <SlotInput
                key={slot.slotId}
                slot={slot}
                displayLabel={slotDisplayLabels.get(slot.slotId) ?? slot.label}
                value={draft?.slotValues[slot.slotId] ?? ''}
                onChange={(value) => onSlotValueChange(slot.slotId, value)}
              />
            )) : (
              <div className="rounded-lg border border-dashed border-white/15 px-5 py-8 text-center">
                <p className="font-16-md text-white">아직 바꿀 항목이 없습니다.</p>
                <p className="mt-2 font-14-rg leading-5 text-white/50">
                  템플릿 준비가 완료되면 AI가 찾은 항목이 표시됩니다. 왼쪽 문장을 드래그해 직접 추가할 수도 있습니다.
                </p>
              </div>
            )}
          </div>
        </div>
        </div>
      )}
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
