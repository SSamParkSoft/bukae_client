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
    platform: 'YOUTUBE',
    status: 'ANALYZING',
    platformVideoId: 'queued-video',
    createdAt: '2026-08-01T01:00:00.000Z',
    updatedAt: '2026-08-01T01:00:00.000Z',
    categoryIds: [],
  },
  {
    referenceAnalysisId: '00000000-0000-4000-8000-000000000002',
    sourceId: '00000000-0000-4000-8000-000000000012',
    title: '완료 레퍼런스',
    platform: 'YOUTUBE',
    status: 'COMPLETED',
    platformVideoId: 'completed-video',
    createdAt: '2026-07-31T01:00:00.000Z',
    updatedAt: '2026-07-31T01:00:00.000Z',
    categoryIds: [],
  },
  {
    referenceAnalysisId: '00000000-0000-4000-8000-000000000003',
    sourceId: '00000000-0000-4000-8000-000000000013',
    title: '실패 레퍼런스',
    platform: 'YOUTUBE',
    status: 'FAILED',
    platformVideoId: 'failed-video',
    createdAt: '2026-07-30T01:00:00.000Z',
    updatedAt: '2026-07-30T01:00:00.000Z',
    categoryIds: [],
  },
]

afterEach(cleanup)

describe('ReferenceHistorySelector', () => {
  it('renders status badges and keeps in-progress rows first without retry action', () => {
    render(createElement(ReferenceHistorySelector, {
      items,
      plan: 'PRO',
      selectedIds: [],
      onChange: vi.fn(),
    }))

    const rows = screen.getAllByText(/레퍼런스$/)
    expect(rows[0].textContent).toContain('진행 중 레퍼런스')
    expect(screen.getByLabelText('상태: 분석 중')).toBeTruthy()
    expect(screen.getByLabelText('상태: 완료')).toBeTruthy()
    expect(screen.queryByRole('button', { name: '다시 분석하기' })).toBeNull()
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
