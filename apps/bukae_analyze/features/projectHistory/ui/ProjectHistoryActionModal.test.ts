// @vitest-environment jsdom

import { createElement, Fragment, type ReactNode } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { HistoryItem } from '@/lib/types/domain/history'

const mocks = vi.hoisted(() => ({ reducedMotion: false }))

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children: ReactNode }) => createElement(Fragment, null, children),
  motion: {
    div: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => createElement('div', props, children),
    section: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => createElement('section', props, children),
  },
  useReducedMotion: () => mocks.reducedMotion,
}))

import { ProjectHistoryActionModal, type ProjectHistoryAction } from './ProjectHistoryActionModal'

const item: HistoryItem = {
  itemType: 'REFERENCE',
  itemId: '11111111-1111-4111-8111-111111111111',
  status: 'COMPLETED',
  occurredAt: '2026-08-01T00:00:00.000Z',
  reference: {
    referenceAnalysisId: '11111111-1111-4111-8111-111111111111',
    sourceId: '22222222-2222-4222-8222-222222222222',
    title: '기존 레퍼런스',
    memo: null,
    sourceUrl: null,
    platform: 'YOUTUBE',
    platformVideoId: 'video-1',
    status: 'COMPLETED',
    failure: null,
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
    categoryIds: [],
    thumbnailUrl: null,
  },
  href: '/reference?referenceAnalysisId=11111111-1111-4111-8111-111111111111',
}

afterEach(() => {
  cleanup()
  mocks.reducedMotion = false
})

function renderModal(action: ProjectHistoryAction, overrides?: { onClose?: () => void; onRename?: (item: HistoryItem, title: string) => Promise<void>; onDelete?: (items: HistoryItem[]) => Promise<void> }) {
  const trigger = document.createElement('button')
  trigger.textContent = '메뉴'
  document.body.append(trigger)
  trigger.focus()
  const onClose = overrides?.onClose ?? vi.fn()
  const onRename = overrides?.onRename ?? vi.fn(async () => undefined)
  const onDelete = overrides?.onDelete ?? vi.fn(async () => undefined)
  const view = render(createElement(ProjectHistoryActionModal, {
    action,
    onClose,
    onRename,
    onDelete,
  }))
  return { trigger, onClose, onRename, onDelete, view }
}

describe('ProjectHistoryActionModal', () => {
  it('submits memo and category edits once while preserving exact input values', async () => {
    let resolveEdit!: () => void
    const onEdit = vi.fn(() => new Promise<void>((resolve) => { resolveEdit = resolve }))
    render(createElement(ProjectHistoryActionModal, {
      action: { type: 'edit', item, returnFocusRef: { current: null } },
      categories: [{ categoryId: '33333333-3333-4333-8333-333333333333', name: '제품', createdAt: '2026-09-22T00:00:00Z' }],
      onClose: vi.fn(),
      onEdit,
      onRename: vi.fn(async () => undefined),
      onDelete: vi.fn(async () => undefined),
    }))

    fireEvent.change(screen.getByRole('textbox', { name: '메모' }), { target: { value: '  새 메모  ' } })
    fireEvent.click(screen.getByRole('checkbox', { name: '제품' }))
    const save = screen.getByRole('button', { name: '저장' })
    fireEvent.click(save)
    fireEvent.click(save)

    expect(onEdit).toHaveBeenCalledTimes(1)
    expect(onEdit).toHaveBeenCalledWith(item, '  새 메모  ', ['33333333-3333-4333-8333-333333333333'])
    resolveEdit()
  })

  it('renders an accessible rename dialog with the current title and focus', async () => {
    renderModal({ type: 'rename', item, returnFocusRef: { current: document.body.querySelector('button') } })

    expect(screen.getByRole('dialog').getAttribute('aria-modal')).toBe('true')
    expect(screen.getByRole('heading', { name: '이름 변경' })).toBeTruthy()
    expect((screen.getByLabelText('프로젝트 이름') as HTMLInputElement).value).toBe('기존 레퍼런스')
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('프로젝트 이름')))
  })

  it('rejects blank or unchanged titles and submits one trimmed title on Enter', async () => {
    const onRename = vi.fn(async () => undefined)
    renderModal({ type: 'rename', item, returnFocusRef: { current: null } }, { onRename })
    const input = screen.getByLabelText('프로젝트 이름')
    const form = input.closest('form')!

    fireEvent.change(input, { target: { value: '   ' } })
    fireEvent.submit(form)
    expect(onRename).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toContain('이름을 입력해주세요')

    fireEvent.change(input, { target: { value: '기존 레퍼런스' } })
    fireEvent.submit(form)
    expect(onRename).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toContain('기존 이름과 다른')

    fireEvent.change(input, { target: { value: '  새 레퍼런스  ' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.submit(form)
    await waitFor(() => expect(onRename).toHaveBeenCalledTimes(1))
    expect(onRename).toHaveBeenCalledWith(item, '새 레퍼런스')
  })

  it('closes rename from cancel, close, backdrop, and Escape while restoring focus', () => {
    const onClose = vi.fn()
    const trigger = document.createElement('button')
    document.body.append(trigger)
    const returnFocusRef = { current: trigger }
    render(createElement(ProjectHistoryActionModal, {
      action: { type: 'rename', item, returnFocusRef },
      onClose,
      onRename: vi.fn(async () => undefined),
      onDelete: vi.fn(async () => undefined),
    }))

    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: '모달 닫기' }))
    fireEvent.mouseDown(screen.getByTestId('project-history-action-modal-backdrop'))
    fireEvent.click(screen.getByRole('button', { name: '취소' }))

    expect(onClose).toHaveBeenCalledTimes(4)
    expect(returnFocusRef.current).toBe(trigger)
  })

  it('uses exact delete copy and does not call delete on close paths', () => {
    const onDelete = vi.fn(async () => undefined)
    const { onClose } = renderModal({ type: 'delete', items: [item], returnFocusRef: { current: null } }, { onDelete })

    expect(screen.getByText('이 프로젝트를 정말 삭제하시겠어요?')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '취소' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.mouseDown(screen.getByTestId('project-history-action-modal-backdrop'))
    expect(onDelete).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('uses exact plural copy, guards duplicate pending deletion, and supports reduced motion', async () => {
    mocks.reducedMotion = true
    let resolveDelete!: () => void
    const onDelete = vi.fn(() => new Promise<void>((resolve) => { resolveDelete = resolve }))
    const secondItem = { ...item, itemId: '33333333-3333-4333-8333-333333333333' }
    const { onClose } = renderModal({ type: 'delete', items: [item, secondItem], returnFocusRef: { current: null } }, { onDelete })

    expect(screen.getByText('선택한 2개 프로젝트를 정말 삭제하시겠어요?')).toBeTruthy()
    const deleteButton = screen.getByRole('button', { name: '삭제' })
    fireEvent.click(deleteButton)
    fireEvent.click(deleteButton)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onDelete).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()

    resolveDelete()
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  })
})
