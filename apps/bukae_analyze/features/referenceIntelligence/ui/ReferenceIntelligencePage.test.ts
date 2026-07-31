// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReferenceCategory, ReferenceHistoryItem } from '@/lib/types/domain/referenceIntelligence'

const mocks = vi.hoisted(() => ({
  submit: vi.fn(async () => null),
  searchParams: new URLSearchParams(),
  historyItems: [] as ReferenceHistoryItem[],
  createCategory: vi.fn(async (name: string) => ({
    categoryId: '00000000-0000-4000-8000-000000000003',
    name,
    createdAt: '2026-08-01T00:00:00',
  })),
}))

vi.mock('next/navigation', () => ({ useSearchParams: () => mocks.searchParams }))
vi.mock('@/components/page/PageTitle', () => ({ PageTitle: ({ title }: { title: string }) => createElement('h1', null, title) }))
vi.mock('../hooks/useReferenceIntelligence', () => ({
  useReferenceCategories: () => ({
    categories: [{ categoryId: '00000000-0000-4000-8000-000000000001', name: '제품 소개', createdAt: '2026-08-01T00:00:00' }] satisfies ReferenceCategory[],
    isLoading: false,
    error: null,
    createCategory: mocks.createCategory,
  }),
  useReferenceHistory: () => ({ history: { items: mocks.historyItems }, isLoading: false }),
  useReferenceIntelligence: () => ({ status: null, result: null, error: null }),
  useReferenceSubmission: () => ({ isSubmitting: false, submitted: null, error: null, submit: mocks.submit }),
}))

import { ReferenceIntelligencePage } from './ReferenceIntelligencePage'

afterEach(() => {
  cleanup()
  mocks.submit.mockClear()
  mocks.createCategory.mockClear()
  mocks.searchParams = new URLSearchParams()
  mocks.historyItems = []
})

describe('ReferenceIntelligencePage submission', () => {
  it('sends selected category UUIDs only and has no category ID text input', async () => {
    render(createElement(ReferenceIntelligencePage))
    fireEvent.change(screen.getByPlaceholderText('YouTube Shorts, Instagram Reels, TikTok URL'), { target: { value: 'https://example.com/video' } })
    fireEvent.change(screen.getByPlaceholderText('레퍼런스 이름'), { target: { value: '제품 소개' } })
    fireEvent.click(screen.getByRole('button', { name: '카테고리' }))
    fireEvent.click(screen.getByRole('checkbox', { name: '제품 소개' }))
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 분석 시작' }))

    await waitFor(() => expect(mocks.submit).toHaveBeenCalledWith({
      sourceUrl: 'https://example.com/video',
      title: '제품 소개',
      categoryIds: ['00000000-0000-4000-8000-000000000001'],
      memo: null,
    }))
    expect(screen.queryByLabelText('카테고리 ID')).toBeNull()
    expect(screen.queryByPlaceholderText('여러 개는 쉼표로 구분')).toBeNull()
  })

  it('blocks the analysis request when no category is selected', async () => {
    render(createElement(ReferenceIntelligencePage))
    fireEvent.change(screen.getByPlaceholderText('YouTube Shorts, Instagram Reels, TikTok URL'), { target: { value: 'https://example.com/video' } })
    fireEvent.change(screen.getByPlaceholderText('레퍼런스 이름'), { target: { value: '제품 소개' } })
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 분석 시작' }))

    expect((await screen.findByRole('alert')).textContent).toContain('카테고리를 1개 이상 선택해주세요')
    expect(mocks.submit).not.toHaveBeenCalled()
  })

  it('keeps click-based category creation outside the analysis form submit path', async () => {
    const { container } = render(createElement(ReferenceIntelligencePage))
    fireEvent.click(screen.getByRole('button', { name: '카테고리' }))
    fireEvent.click(screen.getByRole('button', { name: '+ 카테고리 추가하기' }))
    expect(container.querySelector('form form')).toBeNull()

    const input = screen.getByRole('textbox', { name: '카테고리 이름' })
    fireEvent.change(input, { target: { value: '새 카테고리' } })
    fireEvent.click(screen.getByRole('button', { name: '생성' }))

    await waitFor(() => expect(mocks.createCategory).toHaveBeenCalledWith('새 카테고리'))
    expect(mocks.submit).not.toHaveBeenCalled()
  })

  it('keeps Enter-based category creation outside the analysis form submit path', async () => {
    render(createElement(ReferenceIntelligencePage))
    fireEvent.click(screen.getByRole('button', { name: '카테고리' }))
    fireEvent.click(screen.getByRole('button', { name: '+ 카테고리 추가하기' }))

    const input = screen.getByRole('textbox', { name: '카테고리 이름' })
    fireEvent.change(input, { target: { value: '키보드 카테고리' } })
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', charCode: 13 })

    await waitFor(() => expect(mocks.createCategory).toHaveBeenCalledWith('키보드 카테고리'))
    expect(mocks.submit).not.toHaveBeenCalled()
  })

  it('keeps direct query entry on the existing status route without rendering a new form', () => {
    mocks.searchParams = new URLSearchParams('referenceAnalysisId=00000000-0000-4000-8000-000000000010')
    render(createElement(ReferenceIntelligencePage))

    expect(screen.queryByRole('form')).toBeNull()
  })

  it('restores the existing retry draft through the shared form', () => {
    mocks.historyItems = [{
      referenceAnalysisId: '00000000-0000-4000-8000-000000000011',
      sourceId: '00000000-0000-4000-8000-000000000012',
      title: '실패한 레퍼런스',
      sourceUrl: 'https://example.com/failed-video',
      platform: 'YOUTUBE',
      status: 'FAILED',
      failure: 'ANALYSIS_FAILED',
      summary3Lines: null,
      createdAt: '2026-08-01T00:00:00',
      updatedAt: '2026-08-01T00:01:00',
    }]
    render(createElement(ReferenceIntelligencePage))

    fireEvent.click(screen.getByRole('button', { name: '다시 분석하기' }))

    expect(screen.getByDisplayValue('https://example.com/failed-video')).toBeTruthy()
    expect(screen.getByDisplayValue('실패한 레퍼런스')).toBeTruthy()
    expect(screen.getByRole('button', { name: '카테고리' })).toBeTruthy()
  })
})
