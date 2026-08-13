'use client'

import { useId, useState } from 'react'
import type { ReferenceCategory } from '@/lib/types/domain/referenceIntelligence'

const MAX_SELECTED_CATEGORIES = 10
const MAX_CATEGORY_NAME_LENGTH = 40

interface ReferenceCategorySelectorProps {
  categories: ReferenceCategory[]
  isLoading: boolean
  error: unknown
  selectedCategoryIds: string[]
  onToggleCategory: (categoryId: string) => void
  onCreateCategory: (name: string) => Promise<ReferenceCategory>
  labelHint?: string
  onOpenChange?: (isOpen: boolean) => void
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '카테고리를 불러오지 못했습니다'
}

export function ReferenceCategorySelector({
  categories,
  isLoading,
  error,
  selectedCategoryIds,
  onToggleCategory,
  onCreateCategory,
  labelHint,
  onOpenChange,
}: ReferenceCategorySelectorProps) {
  const inputId = useId()
  const [isOpen, setIsOpen] = useState(false)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [createName, setCreateName] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [selectionError, setSelectionError] = useState<string | null>(null)
  const [createError, setCreateError] = useState<string | null>(null)

  const selectedNames = selectedCategoryIds
    .map((categoryId) => categories.find((category) => category.categoryId === categoryId)?.name)
    .filter((name): name is string => Boolean(name))
  const triggerLabel = selectedCategoryIds.length === 0
    ? '카테고리를 선택해주세요'
    : `${selectedCategoryIds.length}개 선택 · ${selectedNames.slice(0, 2).join(', ')}`

  const handleToggle = (categoryId: string) => {
    const isSelected = selectedCategoryIds.includes(categoryId)
    if (!isSelected && selectedCategoryIds.length >= MAX_SELECTED_CATEGORIES) {
      setSelectionError('카테고리는 최대 10개까지 선택할 수 있어요')
      return
    }
    setSelectionError(null)
    onToggleCategory(categoryId)
  }

  const handleCreate = async () => {
    const trimmedName = createName.trim()
    const normalizedName = trimmedName.toLocaleLowerCase()
    if (!trimmedName) {
      setCreateError('카테고리 이름을 입력해주세요')
      return
    }
    if (trimmedName.length > MAX_CATEGORY_NAME_LENGTH) {
      setCreateError('카테고리 이름은 40자 이내로 입력해주세요')
      return
    }
    if (categories.some((category) => category.name.trim().toLocaleLowerCase() === normalizedName)) {
      setCreateError('동일한 category 이름이 이미 존재합니다.')
      return
    }

    setIsCreating(true)
    setCreateError(null)
    try {
      const created = await onCreateCategory(trimmedName)
      onToggleCategory(created.categoryId)
      setCreateName('')
      setIsCreateOpen(false)
    } catch (nextError) {
      setCreateError(getErrorMessage(nextError))
    } finally {
      setIsCreating(false)
    }
  }

  const openCreate = () => {
    if (selectedCategoryIds.length >= MAX_SELECTED_CATEGORIES) {
      setSelectionError('카테고리는 최대 10개까지 선택할 수 있어요')
      return
    }
    setCreateError(null)
    setIsCreateOpen(true)
  }

  return (
    <div>
      <div className="flex items-baseline gap-2">
        <label htmlFor={inputId} className="font-13-md text-white/70">카테고리</label>
        {labelHint && <span aria-hidden="true" className="text-[12px] leading-none text-white/40">{labelHint}</span>}
      </div>
      <div className="relative mt-2">
        <button
          id={inputId}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => {
            const nextIsOpen = !open
            onOpenChange?.(nextIsOpen)
            return nextIsOpen
          })}
          className="flex min-h-11 w-full items-center justify-between rounded-lg border border-white/10 bg-black/20 px-3 text-left text-white outline-none focus:border-highlight"
        >
          <span className={selectedCategoryIds.length === 0 ? 'text-white/50' : 'text-white'}>{triggerLabel}</span>
          <span aria-hidden="true" className="text-white/50">⌄</span>
        </button>
        {isOpen && (
          <div className="absolute z-20 mt-2 flex max-h-80 w-full flex-col overflow-hidden rounded-lg border border-white/10 bg-[#171717] shadow-xl">
            <div className="max-h-56 overflow-y-auto p-2" role="listbox" aria-label="카테고리 목록" aria-multiselectable="true">
              {isLoading && <p role="status" className="px-2 py-3 font-13-rg text-white/60">카테고리 불러오는 중</p>}
              {!isLoading && Boolean(error) && <p role="alert" className="px-2 py-3 font-13-rg text-red-200">{getErrorMessage(error)}</p>}
              {!isLoading && !error && categories.length === 0 && <p role="status" className="px-2 py-3 font-13-rg text-white/60">등록된 카테고리가 없습니다</p>}
              {!isLoading && !error && categories.length > 0 && categories.map((category) => {
                const checked = selectedCategoryIds.includes(category.categoryId)
                return (
                  <label key={category.categoryId} className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-white hover:bg-white/[0.06]">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggle(category.categoryId)}
                      aria-label={category.name}
                      className="h-4 w-4 accent-highlight"
                    />
                    <span className="font-13-rg">{category.name}</span>
                  </label>
                )
              })}
              {selectionError && <p role="alert" className="px-2 py-2 font-12-rg text-amber-200">{selectionError}</p>}
            </div>
            <div className="shrink-0 border-t border-white/10 p-2">
              {!isCreateOpen ? (
                <button type="button" onClick={openCreate} className="w-full rounded-md px-2 py-2 text-left font-13-md text-highlight hover:bg-white/[0.06]">
                  + 카테고리 추가하기
                </button>
              ) : (
                <div role="group" aria-label="카테고리 추가" className="space-y-2">
                  <label htmlFor={`${inputId}-create`} className="sr-only">카테고리 이름</label>
                  <input
                    id={`${inputId}-create`}
                    value={createName}
                    onChange={(event) => setCreateName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        event.stopPropagation()
                        void handleCreate()
                      }
                    }}
                    maxLength={MAX_CATEGORY_NAME_LENGTH}
                    autoFocus
                    className="h-10 w-full rounded-md border border-white/10 bg-black/20 px-3 text-white outline-none focus:border-highlight"
                    placeholder="카테고리 이름"
                    aria-invalid={Boolean(createError)}
                    disabled={isCreating}
                  />
                  {createError && <p role="alert" className="font-12-rg text-red-200">{createError}</p>}
                  {isCreating && <p role="status" className="font-12-rg text-white/60" aria-busy="true">카테고리 생성 중</p>}
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => { setIsCreateOpen(false); setCreateError(null) }} disabled={isCreating} className="rounded-md px-3 py-2 font-12-md text-white/70 hover:bg-white/[0.06]">취소</button>
                    <button type="button" onClick={() => { void handleCreate() }} disabled={isCreating} className="rounded-md bg-highlight px-3 py-2 font-12-md text-black disabled:opacity-50">생성</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
