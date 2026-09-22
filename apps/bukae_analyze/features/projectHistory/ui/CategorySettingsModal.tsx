'use client'

import { useCallback, useRef, useState, type RefObject } from 'react'
import { X } from 'lucide-react'
import { ModalPortal } from '@/components/overlay/ModalPortal'
import { useDialogFocus } from '@/features/settings/hooks/useDialogFocus'
import type { ReferenceCategory } from '@/lib/types/domain/referenceIntelligence'

interface CategorySettingsModalProps {
  open: boolean
  categories: ReferenceCategory[]
  returnFocusRef: RefObject<HTMLElement | null>
  onClose: () => void
  onCreate: (name: string) => Promise<void>
  onRename: (categoryId: string, name: string) => Promise<void>
  onDelete: (categoryId: string) => Promise<void>
}

export function CategorySettingsModal({ open, categories, returnFocusRef, onClose, onCreate, onRename, onDelete }: CategorySettingsModalProps) {
  const [newName, setNewName] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPending, setIsPending] = useState(false)
  const pendingRef = useRef(false)
  const firstInputRef = useRef<HTMLInputElement | null>(null)
  const handleClose = useCallback(() => {
    if (!pendingRef.current) onClose()
  }, [onClose])
  const dialogRef = useDialogFocus({ open, onClose: handleClose, returnFocusRef, initialFocusRef: firstInputRef })

  const run = async (operation: () => Promise<void>, success: () => void) => {
    if (pendingRef.current) return
    pendingRef.current = true
    setIsPending(true)
    setError(null)
    try {
      await operation()
      success()
    } catch {
      setError('카테고리 변경에 실패했습니다. 입력 내용을 확인하고 다시 시도해주세요.')
    } finally {
      pendingRef.current = false
      setIsPending(false)
    }
  }

  if (!open) return null

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-brand/70 px-4 py-6 backdrop-blur-[6px]" onMouseDown={(event) => { if (event.target === event.currentTarget && !pendingRef.current) onClose() }}>
        <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="category-settings-title" className="w-full max-w-lg rounded-2xl border border-white/10 bg-brand/95 p-5 text-white shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
          <div className="flex items-center justify-between gap-3">
            <h2 id="category-settings-title" className="font-20-md">카테고리 설정</h2>
            <button type="button" aria-label="카테고리 설정 닫기" disabled={isPending} onClick={handleClose} className="inline-flex size-8 items-center justify-center rounded-full text-white/60 hover:bg-white/10 disabled:opacity-40"><X size={18} aria-hidden /></button>
          </div>
          <form className="mt-5 flex gap-2" onSubmit={(event) => { event.preventDefault(); const name = newName.trim(); if (!name || name.length > 40) { setError('카테고리 이름은 1자 이상 40자 이하로 입력해주세요.'); return } void run(() => onCreate(name), () => setNewName('')) }}>
            <label className="sr-only" htmlFor="new-category-name">새 카테고리 이름</label>
            <input ref={firstInputRef} id="new-category-name" value={newName} maxLength={40} disabled={isPending} onChange={(event) => setNewName(event.target.value)} placeholder="새 카테고리 이름" className="h-10 min-w-0 flex-1 rounded-lg border border-white/15 bg-white/[0.06] px-3 font-13-rg outline-none focus:border-highlight/70" />
            <button type="submit" disabled={isPending || !newName.trim()} className="rounded-lg border border-highlight/50 px-3 font-13-md text-highlight disabled:opacity-40">추가</button>
          </form>
          {error ? <p role="alert" className="mt-3 font-13-rg text-red-200">{error}</p> : null}
          <div className="mt-4 max-h-80 space-y-2 overflow-y-auto">
            {categories.length ? categories.map((category) => (
              <div key={category.categoryId} className="rounded-xl border border-white/10 p-3">
                {editingId === category.categoryId ? (
                  <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); const name = editingName.trim(); if (!name || name.length > 40) { setError('카테고리 이름은 1자 이상 40자 이하로 입력해주세요.'); return } void run(() => onRename(category.categoryId, name), () => { setEditingId(null); setEditingName('') }) }}>
                    <label className="sr-only" htmlFor={`category-${category.categoryId}`}>{category.name} 이름 수정</label>
                    <input id={`category-${category.categoryId}`} autoFocus value={editingName} maxLength={40} disabled={isPending} onChange={(event) => setEditingName(event.target.value)} className="h-9 min-w-0 flex-1 rounded-lg border border-white/15 bg-white/[0.06] px-3 font-13-rg outline-none" />
                    <button type="submit" disabled={isPending || !editingName.trim()} className="rounded-lg border border-highlight/50 px-3 font-12-md text-highlight disabled:opacity-40">저장</button>
                    <button type="button" disabled={isPending} onClick={() => setEditingId(null)} className="rounded-lg px-2 font-12-md text-white/60">취소</button>
                  </form>
                ) : confirmDeleteId === category.categoryId ? (
                  <div className="space-y-3">
                    <p className="font-13-rg text-white/75">카테고리 연결만 제거되며 프로젝트와 분석 기록은 그대로 보존됩니다.</p>
                    <div className="flex justify-end gap-2"><button type="button" disabled={isPending} onClick={() => setConfirmDeleteId(null)} className="rounded-lg px-3 py-2 font-12-md text-white/65">취소</button><button type="button" disabled={isPending} onClick={() => void run(() => onDelete(category.categoryId), () => setConfirmDeleteId(null))} className="rounded-lg bg-red-400 px-3 py-2 font-12-md text-white disabled:opacity-40">삭제 확인</button></div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate font-14-rg">{category.name}</span>
                    <div className="flex shrink-0 gap-1"><button type="button" aria-label={`${category.name} 이름 수정`} disabled={isPending} onClick={() => { setEditingId(category.categoryId); setEditingName(category.name); setConfirmDeleteId(null) }} className="rounded-lg px-2 py-1.5 font-12-md text-white/70 hover:bg-white/10">수정</button><button type="button" aria-label={`${category.name} 삭제`} disabled={isPending} onClick={() => { setConfirmDeleteId(category.categoryId); setEditingId(null) }} className="rounded-lg px-2 py-1.5 font-12-md text-red-200 hover:bg-red-400/10">삭제</button></div>
                  </div>
                )}
              </div>
            )) : <p className="py-6 text-center font-13-rg text-white/50">등록된 카테고리가 없습니다.</p>}
          </div>
        </section>
      </div>
    </ModalPortal>
  )
}
