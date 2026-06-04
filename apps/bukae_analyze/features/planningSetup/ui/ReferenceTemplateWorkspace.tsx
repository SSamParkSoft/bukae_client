'use client'

import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react'
import { FileWarning, Plus, RotateCcw, Trash2, Undo2 } from 'lucide-react'
import { PageErrorState } from '@/components/errors/PageErrorState'
import type { ReferenceTemplateFrameworkBlock, ReferenceTemplateSlot } from '@/lib/types/domain'
import type { ReferenceTemplateDraft } from '@/lib/storage/referenceTemplateStorage'
import {
  buildReferenceTemplatePlaceholderCandidates,
  isReferenceTemplatePlaceholder,
} from '../lib/referenceTemplateFrameworkPlaceholders'

const SLOT_PLACEHOLDER_PATTERN = /(\[[^\[\]\n]{1,24}\])/g
const SCROLL_AREA_CLASSNAME = 'h-full space-y-4 overflow-y-scroll pr-6 [scrollbar-color:rgba(255,255,255,0.45)_rgba(255,255,255,0.12)] [scrollbar-gutter:stable] [scrollbar-width:auto] [&::-webkit-scrollbar]:block [&::-webkit-scrollbar]:w-3 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:border-2 [&::-webkit-scrollbar-thumb]:border-transparent [&::-webkit-scrollbar-thumb]:bg-white/45 [&::-webkit-scrollbar-thumb]:bg-clip-padding [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-white/12'
const PANEL_CLASSNAME = 'flex h-[calc(100vh-260px)] min-h-[520px] min-w-0 flex-col overflow-hidden rounded-lg border border-white/12 bg-white/6 p-5'
const SLOT_PILL_CLASSNAME = 'mx-0.5 inline-flex translate-y-[-1px] rounded-md border border-highlight/35 bg-highlight/14 px-1.5 py-0.5 font-15-md leading-5 text-highlight'

function PersistentScrollArea({
  children,
  onMouseUp,
}: {
  children: ReactNode
  onMouseUp?: (event: ReactMouseEvent<HTMLDivElement>) => void
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const [thumb, setThumb] = useState({ top: 4, height: 64 })

  function updateThumb() {
    const element = scrollRef.current
    if (!element) return

    const { scrollTop, scrollHeight, clientHeight } = element
    if (scrollHeight <= clientHeight) {
      setThumb({ top: 4, height: Math.max(48, clientHeight - 8) })
      return
    }

    const trackHeight = Math.max(0, clientHeight - 8)
    const height = Math.max(48, Math.round((clientHeight / scrollHeight) * trackHeight))
    const maxTop = Math.max(4, trackHeight - height + 4)
    const top = 4 + Math.round((scrollTop / (scrollHeight - clientHeight)) * (maxTop - 4))
    setThumb({ top, height })
  }

  useEffect(() => {
    updateThumb()

    const element = scrollRef.current
    if (!element) return

    const resizeObserver = new ResizeObserver(updateThumb)
    resizeObserver.observe(element)

    return () => resizeObserver.disconnect()
  }, [children])

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scrollRef}
        onScroll={updateThumb}
        onMouseUp={onMouseUp}
        className={SCROLL_AREA_CLASSNAME}
      >
        {children}
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-0 right-0 top-0 w-2 rounded-full bg-white/16"
      >
        <div
          className="absolute left-1/2 w-1.5 -translate-x-1/2 rounded-full bg-highlight/80 shadow-[0_0_12px_rgba(139,255,244,0.28)]"
          style={{
            height: thumb.height,
            top: thumb.top,
          }}
        />
      </div>
    </div>
  )
}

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
  const frameworkSlotIds = new Set(framework.flatMap((block) => block.slotIds ?? []))
  const isSlotTextVisible = (slot: ReferenceTemplateSlot) => {
    const originalText = slot.originalText.trim()
    return (
      getSlotPlaceholderTokens(slot).some((token) => frameworkText.includes(token)) ||
      Boolean(originalText && frameworkText.includes(originalText))
    )
  }

  if (frameworkSlotIds.size > 0) {
    return slots.filter((slot) => (
      slot.source === 'custom'
        ? Boolean(slot.originalText.trim() && frameworkText.includes(slot.originalText.trim()))
        : frameworkSlotIds.has(slot.slotId) && isSlotTextVisible(slot)
    ))
  }

  if (!frameworkText.trim()) return slots.filter((slot) => slot.source === 'custom')

  const aiMatches = slots.filter((slot) => (
    slot.source === 'custom' ||
    isSlotTextVisible(slot)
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

function getSlotDisplayText(
  slot: ReferenceTemplateSlot | undefined,
  slotDisplayLabels: Map<string, string>,
  slotValues: Record<string, string>
) {
  if (!slot) return ''

  return slotValues[slot.slotId]?.trim() || slotDisplayLabels.get(slot.slotId) || slot.label
}

function replaceAllLiteral(value: string, search: string, replacement: string): string {
  if (!search) return value

  return value.split(search).join(replacement)
}

function buildVisibleFrameworkBody(
  body: string,
  slots: ReferenceTemplateSlot[],
  slotValues: Record<string, string>
): string {
  return slots.reduce((nextBody, slot) => {
    const replacement = slotValues[slot.slotId]?.trim()
    if (!replacement) return nextBody

    const candidates = [
      ...getSlotPlaceholderTokens(slot),
      slot.originalText.trim(),
    ].filter(Boolean)

    return candidates.reduce((candidateBody, candidate) => (
      replaceAllLiteral(candidateBody, candidate, replacement)
    ), nextBody)
  }, body)
}

function findNextSlotTextMatch(
  text: string,
  literalMatchSlots: ReferenceTemplateSlot[],
  fromIndex: number
): { index: number; slot: ReferenceTemplateSlot } | null {
  let match: { index: number; slot: ReferenceTemplateSlot } | null = null

  literalMatchSlots.forEach((slot) => {
    const value = slot.originalText.trim()
    if (!value) return
    const index = text.indexOf(value, fromIndex)
    if (index < 0) return
    if (!match || index < match.index || (index === match.index && value.length > match.slot.originalText.length)) {
      match = { index, slot }
    }
  })

  return match
}

function renderSlotText(
  part: string,
  literalMatchSlots: ReferenceTemplateSlot[],
  slotDisplayLabels: Map<string, string>,
  slotValues: Record<string, string>,
  keyPrefix: string
) {
  if (literalMatchSlots.length === 0) return <Fragment key={keyPrefix}>{part}</Fragment>

  const nodes: ReactNode[] = []
  let cursor = 0
  let matchIndex = 0

  while (cursor < part.length) {
    const match = findNextSlotTextMatch(part, literalMatchSlots, cursor)
    if (!match) {
      nodes.push(<Fragment key={`${keyPrefix}-text-${cursor}`}>{part.slice(cursor)}</Fragment>)
      break
    }

    if (match.index > cursor) {
      nodes.push(<Fragment key={`${keyPrefix}-text-${cursor}`}>{part.slice(cursor, match.index)}</Fragment>)
    }

    nodes.push(
      <span
        key={`${keyPrefix}-slot-${matchIndex}`}
        className={SLOT_PILL_CLASSNAME}
      >
        {getSlotDisplayText(match.slot, slotDisplayLabels, slotValues)}
      </span>
    )
    cursor = match.index + match.slot.originalText.length
    matchIndex += 1
  }

  return nodes
}

function renderFrameworkBody(
  body: string,
  blockSlotIds: string[] | undefined,
  slotPlaceholderCandidates: Set<string>,
  placeholderTotals: Map<string, number>,
  placeholderOccurrences: Map<string, number>,
  slots: ReferenceTemplateSlot[],
  literalMatchSlots: ReferenceTemplateSlot[],
  slotDisplayLabels: Map<string, string>,
  slotValues: Record<string, string>
) {
  return body.split(SLOT_PLACEHOLDER_PATTERN).map((part, index) => {
    const isPlaceholder = isReferenceTemplatePlaceholder(part, slotPlaceholderCandidates)
    SLOT_PLACEHOLDER_PATTERN.lastIndex = 0

    if (!isPlaceholder) {
      return renderSlotText(part, literalMatchSlots, slotDisplayLabels, slotValues, `${part}-${index}`)
    }

    const occurrence = (placeholderOccurrences.get(part) ?? 0) + 1
    placeholderOccurrences.set(part, occurrence)
    const blockSlots = blockSlotIds?.length
      ? blockSlotIds
        .map((slotId) => slots.find((slot) => slot.slotId === slotId))
        .filter((slot): slot is ReferenceTemplateSlot => Boolean(slot))
      : slots
    const matchingSlots = blockSlots.filter((slot) => getSlotPlaceholderTokens(slot).includes(part))
    const slot = matchingSlots[occurrence - 1] ?? matchingSlots[0]
    const displayToken = getSlotDisplayText(
      slot,
      slotDisplayLabels,
      slotValues
    ) || formatNumberedPlaceholder(part, occurrence, placeholderTotals.get(part) ?? 1)

    return (
      <span
        key={`${part}-${index}-${occurrence}`}
        className={SLOT_PILL_CLASSNAME}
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
  onRemoveSelectedText,
  onUndoLastEdit,
  onResetEdits,
  onSlotValueChange,
}: {
  draft: ReferenceTemplateDraft | null
  errorMessage: string | null
  isLoading?: boolean
  feedbackUrl: string | null
  onStartOver: () => void
  onAddCustomSlot: (selectedText: string) => void
  onRemoveSelectedText: (selectedText: string, options?: { removeEmptyBlock?: boolean }) => void
  onUndoLastEdit: () => void
  onResetEdits: () => void
  onSlotValueChange: (slotId: string, value: string) => void
}) {
  const [selectedText, setSelectedText] = useState('')
  const [selectionPosition, setSelectionPosition] = useState<{ x: number; y: number } | null>(null)
  const [isUndoMenuOpen, setIsUndoMenuOpen] = useState(false)
  const [pendingFullScriptRemoval, setPendingFullScriptRemoval] = useState<string | null>(null)
  const undoMenuRef = useRef<HTMLDivElement | null>(null)
  const lastAddedSelectionRef = useRef<string | null>(null)
  const framework = draft?.result?.displayFramework ?? []
  const slots = [
    ...(draft?.aiSlots ?? []),
    ...(draft?.customSlots ?? []),
  ]
  const visibleSlots = filterSlotsForFramework(slots, framework)
  const hasFramework = framework.length > 0
  const isFailed = draft?.selectedCreationMode === 'reference_template' && draft.status === 'failed'
  const canUndoEdit = (draft?.editHistory.length ?? 0) > 0
  const slotPlaceholderCandidates = buildReferenceTemplatePlaceholderCandidates(visibleSlots)
  const placeholderTotals = countFrameworkPlaceholders(framework, slotPlaceholderCandidates)
  const placeholderOccurrences = new Map<string, number>()
  const slotDisplayLabels = buildSlotDisplayLabels(visibleSlots)
  const literalMatchSlots = visibleSlots
    .filter((slot) => slot.originalText.trim())
    .sort((a, b) => b.originalText.length - a.originalText.length)

  useEffect(() => {
    if (!isUndoMenuOpen) return

    function closeOnOutsideClick(event: MouseEvent) {
      const target = event.target
      if (!(target instanceof Node)) return
      if (undoMenuRef.current?.contains(target)) return
      setIsUndoMenuOpen(false)
    }

    window.addEventListener('mousedown', closeOnOutsideClick)
    return () => window.removeEventListener('mousedown', closeOnOutsideClick)
  }, [isUndoMenuOpen])

  useEffect(() => {
    if (!canUndoEdit) setIsUndoMenuOpen(false)
  }, [canUndoEdit])

  function captureSelection(event: ReactMouseEvent<HTMLDivElement>) {
    const selection = window.getSelection()?.toString().trim() ?? ''
    setSelectedText(selection)
    setSelectionPosition(selection ? { x: event.clientX, y: event.clientY } : null)
  }

  function addSelectedTextAsSlot() {
    if (!selectedText) return
    if (lastAddedSelectionRef.current === selectedText) return

    lastAddedSelectionRef.current = selectedText
    onAddCustomSlot(selectedText)
    setSelectedText('')
    setSelectionPosition(null)
    window.getSelection()?.removeAllRanges()
    window.setTimeout(() => {
      lastAddedSelectionRef.current = null
    }, 300)
  }

  function clearTextSelection() {
    setSelectedText('')
    setSelectionPosition(null)
    window.getSelection()?.removeAllRanges()
  }

  function willRemoveEntireFrameworkBlock(text: string): boolean {
    const normalizedText = text.trim()
    if (!normalizedText) return false

    return framework.some((block) => {
      const visibleBody = buildVisibleFrameworkBody(block.body, visibleSlots, draft?.slotValues ?? {})
      const index = visibleBody.indexOf(normalizedText)
      if (index < 0) return false
      const nextBody = `${visibleBody.slice(0, index)}${visibleBody.slice(index + normalizedText.length)}`
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n[ \t]+/g, '\n')
        .trim()
      return !nextBody
    })
  }

  function removeSelectedTextFromFramework() {
    if (!selectedText) return

    if (willRemoveEntireFrameworkBlock(selectedText)) {
      setPendingFullScriptRemoval(selectedText)
      setSelectedText('')
      setSelectionPosition(null)
      window.getSelection()?.removeAllRanges()
      return
    }

    onRemoveSelectedText(selectedText)
    clearTextSelection()
  }

  function confirmKeepEmptyScriptScene() {
    if (!pendingFullScriptRemoval) return
    onRemoveSelectedText(pendingFullScriptRemoval)
    setPendingFullScriptRemoval(null)
  }

  function confirmRemoveScriptScene() {
    if (!pendingFullScriptRemoval) return
    onRemoveSelectedText(pendingFullScriptRemoval, { removeEmptyBlock: true })
    setPendingFullScriptRemoval(null)
  }

  function undoLastEdit() {
    onUndoLastEdit()
    setIsUndoMenuOpen(false)
  }

  function resetEdits() {
    onResetEdits()
    setIsUndoMenuOpen(false)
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
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(420px,1.15fr)_minmax(320px,0.85fr)]">
        <div className={PANEL_CLASSNAME}>
          <div className="mb-5 flex shrink-0 items-start justify-between gap-4">
            <div>
              <p className="font-16-md text-highlight">스크립트 프레임워크</p>
              <h2 className="mt-1 font-24-md text-white">선택한 문장을 바꿀 항목으로 추가</h2>
            </div>
            <div ref={undoMenuRef} className="relative">
              <button
                type="button"
                aria-label="변경 되돌리기"
                aria-expanded={isUndoMenuOpen}
                disabled={!canUndoEdit}
                onClick={() => setIsUndoMenuOpen((isOpen) => !isOpen)}
                className="inline-flex size-9 items-center justify-center rounded-lg border border-white/14 bg-white/8 text-white/70 transition-colors hover:border-highlight/45 hover:bg-highlight/12 hover:text-highlight disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-white/14 disabled:hover:bg-white/8 disabled:hover:text-white/70"
              >
                <RotateCcw className="size-4" strokeWidth={1.8} aria-hidden />
              </button>
              {canUndoEdit && isUndoMenuOpen ? (
                <div className="absolute right-0 top-10 z-40 w-44 rounded-lg border border-white/12 bg-black/92 p-1 shadow-[0_14px_40px_rgba(0,0,0,0.45)] backdrop-blur">
                  <button
                    type="button"
                    onClick={undoLastEdit}
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left font-14-md text-white/78 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <Undo2 className="size-4" strokeWidth={1.8} aria-hidden />
                    이전 하나만 되돌리기
                  </button>
                  <button
                    type="button"
                    onClick={resetEdits}
                    className="mt-1 flex w-full items-center gap-2 rounded-md px-3 py-2 text-left font-14-md text-white/78 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <RotateCcw className="size-4" strokeWidth={1.8} aria-hidden />
                    전체 되돌리기
                  </button>
                </div>
              ) : null}
            </div>
          </div>

          <PersistentScrollArea onMouseUp={captureSelection}>
            {isLoading ? (
              <ReferenceTemplateLoadingState />
            ) : hasFramework ? framework.map((block) => (
              <article key={block.blockId} className="rounded-lg bg-black/20 p-4">
                <h3 className="font-18-md text-white">{block.title}</h3>
                <p className="mt-3 whitespace-pre-wrap font-16-rg leading-7 text-white/72">
                  {renderFrameworkBody(
                    block.body,
                    block.slotIds,
                    slotPlaceholderCandidates,
                    placeholderTotals,
                    placeholderOccurrences,
                    visibleSlots,
                    literalMatchSlots,
                    slotDisplayLabels,
                    draft?.slotValues ?? {}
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
          </PersistentScrollArea>

          {selectedText && selectionPosition ? (
            <div
              className="fixed z-50 flex -translate-x-1/2 translate-y-3 flex-col gap-1 rounded-lg border border-white/12 bg-black/90 p-1 shadow-[0_10px_34px_rgba(0,0,0,0.42)] backdrop-blur"
              style={{
                left: selectionPosition.x,
                top: selectionPosition.y,
              }}
            >
              <button
                type="button"
                onClick={addSelectedTextAsSlot}
                className="inline-flex items-center gap-2 rounded-md border border-highlight/35 bg-highlight/8 px-4 py-2 font-14-md text-highlight transition-colors hover:border-highlight/60 hover:bg-highlight/14"
              >
                <Plus className="size-4" strokeWidth={1.8} aria-hidden />
                바꿀 항목으로 추가
              </button>
              <button
                type="button"
                onClick={removeSelectedTextFromFramework}
                className="inline-flex items-center gap-2 rounded-md border border-red-400/35 bg-red-500/10 px-4 py-2 font-14-md text-red-200 transition-colors hover:border-red-300/60 hover:bg-red-500/18 hover:text-red-100"
              >
                <Trash2 className="size-4" strokeWidth={1.8} aria-hidden />
                해당 부분 삭제
              </button>
            </div>
          ) : null}

          {pendingFullScriptRemoval ? (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/58 px-6 backdrop-blur-sm">
              <div className="w-full max-w-sm rounded-xl border border-white/14 bg-[#111318] p-5 shadow-[0_22px_70px_rgba(0,0,0,0.55)]">
                <h3 className="font-20-md text-white">스크립트 정보가 다 없어져요.</h3>
                <p className="mt-2 font-15-rg leading-6 text-white/62">맞으신가요?</p>
                <div className="mt-5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={confirmKeepEmptyScriptScene}
                    className="rounded-lg border border-highlight/35 bg-highlight/10 px-4 py-2.5 font-15-md text-highlight transition-colors hover:border-highlight/60 hover:bg-highlight/16"
                  >
                    맞아요
                  </button>
                  <button
                    type="button"
                    onClick={confirmRemoveScriptScene}
                    className="rounded-lg border border-red-400/35 bg-red-500/10 px-4 py-2.5 font-15-md text-red-200 transition-colors hover:border-red-300/60 hover:bg-red-500/18 hover:text-red-100"
                  >
                    씬도 없애기
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <div className={PANEL_CLASSNAME}>
          <div className="mb-5 shrink-0">
            <p className="font-16-md text-highlight">바꿀 항목 입력</p>
            <h2 className="mt-1 font-24-md text-white">제작할 영상에 맞게 변경이 필요해요</h2>
          </div>

          <PersistentScrollArea>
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
          </PersistentScrollArea>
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
