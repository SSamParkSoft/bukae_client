// @vitest-environment jsdom

import { createElement, Fragment, type ReactNode } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReferenceHistoryItem } from '@/lib/types/domain/referenceIntelligence'

const mocks = vi.hoisted(() => ({
  createCommonHistory: vi.fn(),
  history: {
    history: null as { items: ReferenceHistoryItem[] } | null,
    isLoading: false,
    error: null as unknown,
  },
}))

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children: ReactNode }) => createElement(Fragment, null, children),
  motion: {
    div: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => createElement('div', props, children),
    section: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => createElement('section', props, children),
  },
  useReducedMotion: () => false,
}))

vi.mock('@/features/referenceIntelligence/hooks/useReferenceIntelligence', () => ({
  useReferenceHistory: () => mocks.history,
}))

vi.mock('@/lib/services/history', () => ({
  createCommonHistory: mocks.createCommonHistory,
}))

import { AnalyzeHomeCommonAnalysisModal } from './AnalyzeHomeCommonAnalysisModal'

function item(index: number, status: ReferenceHistoryItem['status'] = 'COMPLETED'): ReferenceHistoryItem {
  return {
    referenceAnalysisId: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    sourceId: `00000000-0000-4000-8100-${String(index).padStart(12, '0')}`,
    title: `완료 레퍼런스 ${index}`,
    platform: 'YOUTUBE',
    platformVideoId: `video-${index}`,
    status,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
    categoryIds: [],
  }
}

afterEach(() => {
  cleanup()
  mocks.createCommonHistory.mockReset()
  mocks.history = { history: null, isLoading: false, error: null }
})

function renderModal(onSubmitted = vi.fn()) {
  return {
    onSubmitted,
    ...render(createElement(AnalyzeHomeCommonAnalysisModal, {
      open: true,
      returnFocusRef: { current: null },
      onClose: vi.fn(),
      onSubmitted,
    })),
  }
}

describe('AnalyzeHomeCommonAnalysisModal', () => {
  it('shows completed Reference records only and creates Common analysis from 2–5 selected ids', async () => {
    const completed = [item(1), item(2), item(3), item(4), item(5), item(6)]
    mocks.history = { history: { items: [...completed, item(7, 'FAILED'), item(8, 'ANALYZING')] }, isLoading: false, error: null }
    mocks.createCommonHistory.mockResolvedValue({ commonAnalysisId: '00000000-0000-4000-8000-000000000099' })
    const { onSubmitted } = renderModal()

    expect(screen.getByText('완료 레퍼런스 1')).toBeTruthy()
    expect(screen.queryByText('완료 레퍼런스 7')).toBeNull()
    expect(screen.queryByText('완료 레퍼런스 8')).toBeNull()
    const submit = screen.getByRole('button', { name: '공통 분석 시작하기' })
    expect((submit as HTMLButtonElement).disabled).toBe(true)

    for (const current of completed.slice(0, 5)) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(current.title!) }))
    }
    expect((submit as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: /완료 레퍼런스 6/ }))
    expect(screen.getByRole('button', { name: /완료 레퍼런스 6/ }).getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(submit)

    await waitFor(() => expect(mocks.createCommonHistory).toHaveBeenCalledWith({
      items: completed.slice(0, 5).map(({ referenceAnalysisId }) => ({ itemType: 'REFERENCE', itemId: referenceAnalysisId })),
      title: null,
    }))
    expect(onSubmitted).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000099')
  })

  it('keeps the modal open and reports a create failure', async () => {
    mocks.history = { history: { items: [item(1), item(2)] }, isLoading: false, error: null }
    mocks.createCommonHistory.mockRejectedValue(new Error('unavailable'))
    const { onSubmitted } = renderModal()

    fireEvent.click(screen.getByRole('button', { name: /완료 레퍼런스 1/ }))
    fireEvent.click(screen.getByRole('button', { name: /완료 레퍼런스 2/ }))
    fireEvent.click(screen.getByRole('button', { name: '공통 분석 시작하기' }))

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('공통 분석을 시작하지 못했습니다'))
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(onSubmitted).not.toHaveBeenCalled()
  })

  it('renders loading, history-error, and no-completed states without a create control becoming available', () => {
    mocks.history = { history: null, isLoading: true, error: null }
    const { rerender } = renderModal()
    expect(screen.getByRole('status').textContent).toContain('불러오는 중')

    mocks.history = { history: null, isLoading: false, error: new Error('failed') }
    rerender(createElement(AnalyzeHomeCommonAnalysisModal, {
      open: true,
      returnFocusRef: { current: null },
      onClose: vi.fn(),
      onSubmitted: vi.fn(),
    }))
    expect(screen.getByRole('alert').textContent).toContain('기록을 불러오지 못했습니다')

    mocks.history = { history: { items: [item(1, 'FAILED')] }, isLoading: false, error: null }
    rerender(createElement(AnalyzeHomeCommonAnalysisModal, {
      open: true,
      returnFocusRef: { current: null },
      onClose: vi.fn(),
      onSubmitted: vi.fn(),
    }))
    expect(screen.getByRole('status').textContent).toContain('완료된 레퍼런스 분석이 아직 없어요')
    expect((screen.getByRole('button', { name: '공통 분석 시작하기' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
