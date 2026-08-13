// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReferenceHistoryItem } from '@/lib/types/domain/referenceIntelligence'
import { ReferenceHistorySelector } from './ReferenceHistorySelector'

const items: ReferenceHistoryItem[] = [
  {
    referenceAnalysisId: '00000000-0000-4000-8000-000000000001',
    sourceId: '00000000-0000-4000-8000-000000000011',
    title: '진행 중 레퍼런스',
    sourceUrl: 'https://example.com/queued',
    platform: 'YOUTUBE',
    status: 'ANALYZING',
    failure: null,
    memo: null,
    platformVideoId: 'queued-video',
    result: null,
    createdAt: '2026-08-01T01:00:00.000Z',
    updatedAt: '2026-08-01T01:00:00.000Z',
  },
  {
    referenceAnalysisId: '00000000-0000-4000-8000-000000000002',
    sourceId: '00000000-0000-4000-8000-000000000012',
    title: '완료 레퍼런스',
    sourceUrl: 'https://example.com/completed',
    platform: 'YOUTUBE',
    status: 'COMPLETED',
    failure: null,
    memo: null,
    platformVideoId: 'completed-video',
    result: null,
    createdAt: '2026-07-31T01:00:00.000Z',
    updatedAt: '2026-07-31T01:00:00.000Z',
  },
  {
    referenceAnalysisId: '00000000-0000-4000-8000-000000000003',
    sourceId: '00000000-0000-4000-8000-000000000013',
    title: '실패 레퍼런스',
    sourceUrl: 'https://example.com/failed',
    platform: 'YOUTUBE',
    status: 'FAILED',
    failure: { code: 'INTERNAL', message: '분석 실패', retryable: false },
    memo: null,
    platformVideoId: 'failed-video',
    result: null,
    createdAt: '2026-07-30T01:00:00.000Z',
    updatedAt: '2026-07-30T01:00:00.000Z',
  },
]

afterEach(cleanup)

describe('ReferenceHistorySelector', () => {
  it('renders status badges, keeps in-progress rows first, and starts a fresh retry', () => {
    const onRetry = vi.fn()
    render(createElement(ReferenceHistorySelector, {
      items,
      plan: 'PRO',
      selectedIds: [],
      onChange: vi.fn(),
      onRetry,
    }))

    const rows = screen.getAllByText(/레퍼런스$/)
    expect(rows[0].textContent).toContain('진행 중 레퍼런스')
    expect(screen.getByLabelText('상태: 분석 중')).toBeTruthy()
    expect(screen.getByLabelText('상태: 완료')).toBeTruthy()
    expect(screen.getByRole('button', { name: '다시 분석하기' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '다시 분석하기' }))
    expect(onRetry).toHaveBeenCalledWith(items[2])
  })

  it('allows common selection only for completed rows', () => {
    const onChange = vi.fn()
    render(createElement(ReferenceHistorySelector, {
      items,
      plan: 'PRO',
      selectedIds: [],
      onChange,
    }))

    fireEvent.click(screen.getByRole('button', { name: /완료 레퍼런스/ }))
    expect(onChange).toHaveBeenCalledWith([items[1].referenceAnalysisId])
    expect(screen.queryByRole('button', { name: /진행 중 레퍼런스/ })).toBeNull()
  })
})
