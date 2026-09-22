// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CategorySettingsModal } from './CategorySettingsModal'

const category = { categoryId: '11111111-1111-4111-8111-111111111111', name: '제품 소개', createdAt: '2026-09-22T00:00:00Z' }

afterEach(cleanup)

describe('CategorySettingsModal', () => {
  it('keeps rename input after failure and supports retry without duplicate submission', async () => {
    let rejectRename!: (error: Error) => void
    const onRename = vi.fn(() => new Promise<void>((_resolve, reject) => { rejectRename = reject }))
    render(createElement(CategorySettingsModal, {
      open: true,
      categories: [category],
      returnFocusRef: { current: null },
      onClose: vi.fn(),
      onCreate: vi.fn(async () => undefined),
      onRename,
      onDelete: vi.fn(async () => undefined),
    }))

    fireEvent.click(screen.getByRole('button', { name: '제품 소개 이름 수정' }))
    const input = screen.getByRole('textbox', { name: '제품 소개 이름 수정' }) as HTMLInputElement
    fireEvent.change(input, { target: { value: '새 이름' } })
    fireEvent.click(screen.getByRole('button', { name: '저장' }))
    fireEvent.click(screen.getByRole('button', { name: '저장' }))
    expect(onRename).toHaveBeenCalledTimes(1)
    rejectRename(new Error('failed'))

    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy())
    expect(input.value).toBe('새 이름')
  })

  it('explains preservation before deleting a category', async () => {
    const onDelete = vi.fn(async () => undefined)
    render(createElement(CategorySettingsModal, {
      open: true,
      categories: [category],
      returnFocusRef: { current: null },
      onClose: vi.fn(),
      onCreate: vi.fn(async () => undefined),
      onRename: vi.fn(async () => undefined),
      onDelete,
    }))

    fireEvent.click(screen.getByRole('button', { name: '제품 소개 삭제' }))
    expect(screen.getByText('카테고리 연결만 제거되며 프로젝트와 분석 기록은 그대로 보존됩니다.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '삭제 확인' }))
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith(category.categoryId))
  })
})
