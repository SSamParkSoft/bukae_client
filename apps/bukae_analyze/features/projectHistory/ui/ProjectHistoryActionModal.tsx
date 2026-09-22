'use client'

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useRef, useState, type RefObject } from 'react'
import { X } from 'lucide-react'
import { ModalPortal } from '@/components/overlay/ModalPortal'
import { useDialogFocus } from '@/features/settings/hooks/useDialogFocus'
import type { HistoryItem } from '@/lib/types/domain/history'
import type { ReferenceCategory } from '@/lib/types/domain/referenceIntelligence'

export type ProjectHistoryAction =
  | {
      type: 'edit'
      item: HistoryItem
      returnFocusRef: RefObject<HTMLElement | null>
    }
  | {
      type: 'rename'
      item: HistoryItem
      returnFocusRef: RefObject<HTMLElement | null>
    }
  | {
      type: 'delete'
      items: HistoryItem[]
      returnFocusRef: RefObject<HTMLElement | null>
    }

export interface ProjectHistoryActionModalProps {
  action: ProjectHistoryAction | null
  onClose: () => void
  onRename: (item: HistoryItem, nextTitle: string) => Promise<void>
  onDelete: (items: HistoryItem[]) => Promise<void>
  onEdit?: (item: HistoryItem, memo: string, categoryIds: string[]) => Promise<void>
  categories?: ReferenceCategory[]
}

const MOTION_DURATION_SECONDS = 0.2

function itemTitle(item: HistoryItem): string {
  if (item.itemType === 'PROJECT') return item.title
  if (item.itemType === 'REFERENCE') return item.reference.title ?? ''
  return item.common.title?.trim() || '기획 인사이트'
}

function actionKey(action: ProjectHistoryAction): string {
  if (action.type === 'edit') return `edit:${action.item.itemType}:${action.item.itemId}`
  if (action.type === 'rename') return `rename:${action.item.itemType}:${action.item.itemId}`
  return `delete:${action.items.map(({ itemType, itemId }) => `${itemType}:${itemId}`).join('|')}`
}

function itemMemo(item: HistoryItem): string {
  if (item.itemType === 'PROJECT') return item.memo ?? ''
  if (item.itemType === 'REFERENCE') return item.reference.memo ?? ''
  return item.common.memo ?? ''
}

function itemCategoryIds(item: HistoryItem): string[] {
  if (item.itemType === 'PROJECT') return item.categoryIds
  if (item.itemType === 'REFERENCE') return item.reference.categoryIds
  return item.common.categoryIds
}

export function ProjectHistoryActionModal({
  action,
  onClose,
  onRename,
  onDelete,
  onEdit,
  categories = [],
}: ProjectHistoryActionModalProps) {
  const [draftTitle, setDraftTitle] = useState(() => action?.type === 'rename' ? itemTitle(action.item) : '')
  const [draftMemo, setDraftMemo] = useState(() => action?.type === 'edit' ? itemMemo(action.item) : '')
  const [draftCategoryIds, setDraftCategoryIds] = useState<string[]>(() => action?.type === 'edit' ? itemCategoryIds(action.item) : [])
  const [error, setError] = useState<string | null>(null)
  const [isPending, setIsPending] = useState(false)
  const isPendingRef = useRef(false)
  const firstInputRef = useRef<HTMLInputElement | null>(null)
  const memoInputRef = useRef<HTMLTextAreaElement | null>(null)
  const deleteConfirmRef = useRef<HTMLButtonElement | null>(null)
  const shouldReduceMotion = useReducedMotion() === true
  const open = action !== null
  const initialFocusRef: RefObject<HTMLElement | null> = action?.type === 'edit' ? memoInputRef : action?.type === 'rename' ? firstInputRef : deleteConfirmRef

  const handleClose = useCallback(() => {
    if (isPendingRef.current) return
    onClose()
  }, [onClose])

  const dialogRef = useDialogFocus({
    open,
    onClose: handleClose,
    returnFocusRef: action?.returnFocusRef ?? { current: null },
    initialFocusRef,
  })

  const transition = {
    duration: shouldReduceMotion ? 0 : MOTION_DURATION_SECONDS,
    ease: 'easeOut' as const,
  }

  const submitRename = async () => {
    if (action?.type !== 'rename' || isPendingRef.current) return
    const nextTitle = draftTitle.trim()
    const currentTitle = itemTitle(action.item).trim()
    if (!nextTitle) {
      setError('이름을 입력해주세요.')
      return
    }
    if (nextTitle === currentTitle) {
      setError('기존 이름과 다른 이름을 입력해주세요.')
      return
    }

    isPendingRef.current = true
    setIsPending(true)
    setError(null)
    try {
      await onRename(action.item, nextTitle)
      onClose()
    } catch {
      setError('이름 변경에 실패했습니다.')
    } finally {
      isPendingRef.current = false
      setIsPending(false)
    }
  }

  const submitDelete = async () => {
    if (action?.type !== 'delete' || isPendingRef.current) return
    isPendingRef.current = true
    setIsPending(true)
    setError(null)
    try {
      await onDelete(action.items)
      onClose()
    } catch {
      setError('삭제에 실패했습니다.')
    } finally {
      isPendingRef.current = false
      setIsPending(false)
    }
  }

  const submitEdit = async () => {
    if (action?.type !== 'edit' || isPendingRef.current) return
    if (draftMemo.length > 1000) {
      setError('메모는 1000자 이하로 입력해주세요.')
      return
    }
    if (draftCategoryIds.length > 10) {
      setError('카테고리는 최대 10개까지 선택할 수 있습니다.')
      return
    }
    isPendingRef.current = true
    setIsPending(true)
    setError(null)
    try {
      if (!onEdit) throw new Error('Missing edit handler')
      await onEdit(action.item, draftMemo, draftCategoryIds)
      onClose()
    } catch {
      setError('메모·카테고리 변경에 실패했습니다.')
    } finally {
      isPendingRef.current = false
      setIsPending(false)
    }
  }

  return (
    <ModalPortal>
      <AnimatePresence initial={false}>
        {action ? (
          <motion.div
            key={actionKey(action)}
            data-testid="project-history-action-modal-backdrop"
            className="fixed inset-0 z-[100] flex items-center justify-center bg-brand/70 px-4 py-6 backdrop-blur-[6px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={transition}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) handleClose()
            }}
          >
            <motion.section
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="project-history-action-dialog-title"
              aria-describedby="project-history-action-dialog-description"
              className="max-h-[calc(100dvh-3rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-white/10 bg-brand/95 p-5 text-white shadow-[0_24px_80px_rgba(0,0,0,0.45)] backdrop-glass-strong"
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={transition}
              onMouseDown={(event) => event.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 id="project-history-action-dialog-title" className="font-20-md text-white">
                    {action.type === 'edit' ? '메모·카테고리 편집' : action.type === 'rename' ? '이름 변경' : '프로젝트 삭제'}
                  </h2>
                  <p id="project-history-action-dialog-description" className="mt-2 font-13-rg text-white/65">
                    {action.type === 'edit'
                      ? '카드에 표시할 메모와 카테고리를 편집해주세요.'
                      : action.type === 'rename'
                      ? '프로젝트 이름을 변경해주세요.'
                      : action.items.length === 1
                        ? '이 프로젝트를 정말 삭제하시겠어요?'
                        : `선택한 ${action.items.length}개 프로젝트를 정말 삭제하시겠어요?`}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="모달 닫기"
                  disabled={isPending}
                  onClick={handleClose}
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <X aria-hidden size={18} strokeWidth={1.8} />
                </button>
              </div>

              {action.type === 'edit' ? (
                <form className="mt-5 grid gap-4" onSubmit={(event) => { event.preventDefault(); void submitEdit() }}>
                  <label className="grid gap-2 font-13-md text-white/80">
                    <span>메모</span>
                    <textarea ref={memoInputRef} aria-label="메모" aria-describedby="project-history-memo-count" value={draftMemo} maxLength={1000} disabled={isPending} onChange={(event) => setDraftMemo(event.target.value)} aria-invalid={error !== null} className="min-h-28 resize-y rounded-xl border border-white/15 bg-white/[0.06] p-3 font-14-rg text-white outline-none focus:border-highlight/70 disabled:opacity-50" />
                    <span id="project-history-memo-count" className="text-right font-11-rg text-white/45">{draftMemo.length}/1000</span>
                  </label>
                  <fieldset className="grid gap-2" disabled={isPending}>
                    <legend className="font-13-md text-white/80">카테고리</legend>
                    <div className="max-h-44 space-y-1 overflow-y-auto rounded-xl border border-white/10 p-2">
                      {categories.length ? categories.map((category) => (
                        <label key={category.categoryId} className="flex items-center gap-2 rounded-lg px-2 py-2 font-13-rg text-white/80 hover:bg-white/[0.06]">
                          <input type="checkbox" checked={draftCategoryIds.includes(category.categoryId)} onChange={() => setDraftCategoryIds((current) => current.includes(category.categoryId) ? current.filter((id) => id !== category.categoryId) : current.length < 10 ? [...current, category.categoryId] : current)} />
                          <span>{category.name}</span>
                        </label>
                      )) : <p className="px-2 py-2 font-13-rg text-white/50">등록된 카테고리가 없습니다.</p>}
                    </div>
                  </fieldset>
                  {error ? <p role="alert" className="font-13-rg text-red-200">{error}</p> : null}
                  <div className="flex justify-end gap-2">
                    <button type="button" disabled={isPending} onClick={handleClose} className="rounded-lg border border-white/15 px-4 py-2 font-13-md text-white/75 disabled:opacity-40">취소</button>
                    <button type="submit" disabled={isPending} className="rounded-lg bg-highlight px-4 py-2 font-13-md text-black disabled:cursor-not-allowed disabled:opacity-40">저장</button>
                  </div>
                </form>
              ) : action.type === 'rename' ? (
                <form
                  className="mt-5 grid gap-4"
                  onSubmit={(event) => {
                    event.preventDefault()
                    void submitRename()
                  }}
                >
                  <label className="grid gap-2 font-13-md text-white/80">
                    <span>프로젝트 이름</span>
                    <input
                      ref={firstInputRef}
                      value={draftTitle}
                      onChange={(event) => setDraftTitle(event.target.value)}
                      disabled={isPending}
                      aria-invalid={error !== null}
                      aria-describedby={error ? 'project-history-action-dialog-error' : undefined}
                      className="h-11 rounded-xl border border-white/15 bg-white/[0.06] px-3 font-14-rg text-white outline-none focus:border-highlight/70 disabled:opacity-50"
                    />
                  </label>
                  {error ? <p id="project-history-action-dialog-error" role="alert" className="font-13-rg text-red-200">{error}</p> : null}
                  <div className="flex justify-end gap-2">
                    <button type="button" disabled={isPending} onClick={handleClose} className="rounded-lg border border-white/15 px-4 py-2 font-13-md text-white/75 disabled:opacity-40">취소</button>
                    <button type="submit" disabled={isPending} className="rounded-lg bg-highlight px-4 py-2 font-13-md text-black disabled:cursor-not-allowed disabled:opacity-40">저장</button>
                  </div>
                </form>
              ) : (
                <div className="mt-5 grid gap-4">
                  {error ? <p role="alert" className="font-13-rg text-red-200">{error}</p> : null}
                  <div className="flex justify-end gap-2">
                    <button type="button" disabled={isPending} onClick={handleClose} className="rounded-lg border border-white/15 px-4 py-2 font-13-md text-white/75 disabled:opacity-40">취소</button>
                    <button ref={deleteConfirmRef} type="button" disabled={isPending} onClick={() => void submitDelete()} className="rounded-lg bg-red-400 px-4 py-2 font-13-md text-white disabled:cursor-not-allowed disabled:opacity-40">삭제</button>
                  </div>
                </div>
              )}
            </motion.section>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </ModalPortal>
  )
}
