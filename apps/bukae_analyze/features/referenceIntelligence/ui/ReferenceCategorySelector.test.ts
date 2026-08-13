// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReferenceCategory } from '@/lib/types/domain/referenceIntelligence'
import { ReferenceCategorySelector } from './ReferenceCategorySelector'

const categories: ReferenceCategory[] = [
  { categoryId: '00000000-0000-4000-8000-000000000001', name: '제품 소개', createdAt: '2026-08-01T00:00:00' },
  { categoryId: '00000000-0000-4000-8000-000000000002', name: '브이로그', createdAt: '2026-08-01T00:00:00' },
]

function renderSelector(overrides: Partial<React.ComponentProps<typeof ReferenceCategorySelector>> = {}) {
  return render(createElement(ReferenceCategorySelector, {
    categories,
    isLoading: false,
    error: null,
    selectedCategoryIds: [],
    onToggleCategory: vi.fn(),
    onCreateCategory: vi.fn(async (name: string) => ({ ...categories[0], name })),
    ...overrides,
  }))
}

afterEach(() => cleanup())

describe('ReferenceCategorySelector', () => {
  it('shows a closed placeholder and accessible name checkboxes when opened', () => {
    renderSelector()

    const trigger = screen.getByRole('button', { name: '카테고리' })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.textContent).toContain('카테고리를 선택해주세요')
    fireEvent.click(trigger)

    expect(screen.getByRole('checkbox', { name: '제품 소개' })).not.toBeNull()
    expect(screen.getByRole('checkbox', { name: '브이로그' })).not.toBeNull()
    expect(screen.getByRole('button', { name: '+ 카테고리 추가하기' })).not.toBeNull()
  })

  it('reports dropdown visibility to its container', () => {
    const onOpenChange = vi.fn()
    renderSelector({ onOpenChange })

    const trigger = screen.getByRole('button', { name: '카테고리' })
    fireEvent.click(trigger)
    fireEvent.click(trigger)

    expect(onOpenChange).toHaveBeenNthCalledWith(1, true)
    expect(onOpenChange).toHaveBeenNthCalledWith(2, false)
  })

  it('renders loading and empty states while keeping the add CTA', () => {
    const { rerender } = renderSelector({ isLoading: true })
    fireEvent.click(screen.getByRole('button', { name: '카테고리' }))
    expect(screen.getByText('카테고리 불러오는 중')).not.toBeNull()

    rerender(createElement(ReferenceCategorySelector, {
      categories: [],
      isLoading: false,
      error: null,
      selectedCategoryIds: [],
      onToggleCategory: vi.fn(),
      onCreateCategory: vi.fn(async () => categories[0]),
    }))
    expect(screen.getByRole('status').textContent).toContain('등록된 카테고리가 없습니다')
    expect(screen.getByRole('button', { name: '+ 카테고리 추가하기' })).not.toBeNull()
  })

  it('renders fetch errors and preserves the fixed add footer', () => {
    renderSelector({ error: new Error('카테고리를 불러오지 못했습니다') })
    fireEvent.click(screen.getByRole('button', { name: '카테고리' }))

    expect(screen.getByRole('alert').textContent).toContain('카테고리를 불러오지 못했습니다')
    expect(screen.getByRole('button', { name: '+ 카테고리 추가하기' })).not.toBeNull()
  })

  it('reflects selected categories and rejects an eleventh selection', () => {
    const manyCategories = Array.from({ length: 11 }, (_, index) => ({
      categoryId: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      name: `카테고리 ${index + 1}`,
      createdAt: '2026-08-01T00:00:00',
    }))
    const onToggleCategory = vi.fn()
    renderSelector({ categories: manyCategories, selectedCategoryIds: manyCategories.slice(0, 10).map((category) => category.categoryId), onToggleCategory })
    fireEvent.click(screen.getByRole('button', { name: '카테고리' }))

    expect((screen.getByRole('checkbox', { name: '카테고리 1' }) as HTMLInputElement).checked).toBe(true)
    fireEvent.click(screen.getByRole('checkbox', { name: '카테고리 11' }))
    expect(screen.getByRole('alert').textContent).toContain('카테고리는 최대 10개까지 선택할 수 있어요')
    expect(onToggleCategory).not.toHaveBeenCalled()
  })

  it('creates inside the dropdown and auto-selects the returned category', async () => {
    const onToggleCategory = vi.fn()
    const created = { categoryId: '00000000-0000-4000-8000-000000000003', name: '신규 카테고리', createdAt: '2026-08-01T00:00:00' }
    const onCreateCategory = vi.fn(async () => created)
    renderSelector({ categories: [], onToggleCategory, onCreateCategory })

    fireEvent.click(screen.getByRole('button', { name: '카테고리' }))
    fireEvent.click(screen.getByRole('button', { name: '+ 카테고리 추가하기' }))
    fireEvent.change(screen.getByRole('textbox', { name: '카테고리 이름' }), { target: { value: '신규 카테고리' } })
    fireEvent.click(screen.getByRole('button', { name: '생성' }))

    await waitFor(() => expect(onCreateCategory).toHaveBeenCalledWith('신규 카테고리'))
    expect(onToggleCategory).toHaveBeenCalledWith(created.categoryId)
    expect(screen.getByRole('button', { name: '+ 카테고리 추가하기' })).not.toBeNull()
    expect(screen.queryByRole('textbox', { name: '카테고리 이름' })).toBeNull()
  })

  it('blocks blank and duplicate names accessibly without creating', () => {
    const onCreateCategory = vi.fn(async () => categories[0])
    renderSelector({ onCreateCategory })
    fireEvent.click(screen.getByRole('button', { name: '카테고리' }))
    fireEvent.click(screen.getByRole('button', { name: '+ 카테고리 추가하기' }))
    const input = screen.getByRole('textbox', { name: '카테고리 이름' })

    fireEvent.click(screen.getByRole('button', { name: '생성' }))
    expect(screen.getByRole('alert').textContent).toContain('카테고리 이름을 입력해주세요')
    fireEvent.change(input, { target: { value: ' 제품 소개 ' } })
    fireEvent.click(screen.getByRole('button', { name: '생성' }))
    expect(screen.getByRole('alert').textContent).toContain('동일한 category 이름이 이미 존재합니다.')
    expect(onCreateCategory).not.toHaveBeenCalled()
  })

  it('rejects overlong names and keeps API failures accessible', async () => {
    const onCreateCategory = vi.fn(async () => { throw new Error('동일한 category 이름이 이미 존재합니다.') })
    renderSelector({ onCreateCategory })
    fireEvent.click(screen.getByRole('button', { name: '카테고리' }))
    fireEvent.click(screen.getByRole('button', { name: '+ 카테고리 추가하기' }))
    const input = screen.getByRole('textbox', { name: '카테고리 이름' })
    fireEvent.change(input, { target: { value: 'x'.repeat(41) } })
    fireEvent.click(screen.getByRole('button', { name: '생성' }))
    expect(screen.getByRole('alert').textContent).toContain('카테고리 이름은 40자 이내로 입력해주세요')
    expect(onCreateCategory).not.toHaveBeenCalled()

    fireEvent.change(input, { target: { value: '새 이름' } })
    fireEvent.click(screen.getByRole('button', { name: '생성' }))
    await waitFor(() => expect(onCreateCategory).toHaveBeenCalledWith('새 이름'))
    expect(screen.getByRole('alert').textContent).toContain('동일한 category 이름이 이미 존재합니다.')
  })
})
