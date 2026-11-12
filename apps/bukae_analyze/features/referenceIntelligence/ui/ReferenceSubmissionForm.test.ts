// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReferenceCategory } from '@/lib/types/domain/referenceIntelligence'
import { ServiceResponseError } from '@/lib/services/apiError'

const mocks = vi.hoisted(() => ({
  submit: vi.fn<() => Promise<{ referenceAnalysisId: string } | null>>(async () => ({
    referenceAnalysisId: '00000000-0000-4000-8000-000000000010',
  })),
  createCategory: vi.fn(async (name: string) => ({
    categoryId: '00000000-0000-4000-8000-000000000003',
    name,
    createdAt: '2026-08-01T00:00:00',
  })),
  submitError: null as string | null,
}))

vi.mock('../hooks/useReferenceIntelligence', () => ({
  useReferenceCategories: () => ({
    categories: [{
      categoryId: '00000000-0000-4000-8000-000000000001',
      name: '제품 소개',
      createdAt: '2026-08-01T00:00:00',
    }] satisfies ReferenceCategory[],
    isLoading: false,
    error: null,
    createCategory: mocks.createCategory,
  }),
  useReferenceSubmission: () => ({
    isSubmitting: false,
    error: mocks.submitError,
    submit: mocks.submit,
  }),
}))

import { ReferenceSubmissionForm } from './ReferenceSubmissionForm'

afterEach(() => {
  cleanup()
  mocks.submit.mockClear()
  mocks.createCategory.mockClear()
  mocks.submitError = null
})

describe('ReferenceSubmissionForm', () => {
  it.each([
    ['PLAN001', 402, 'Beta 체험을 모두 사용했어요'],
    ['PLAN002', 403, 'Pro 구독이 필요한 기능이에요'],
  ])('shows plan guidance for %s instead of the raw API error', (code, status, message) => {
    mocks.submitError = new ServiceResponseError('레퍼런스 분석 요청 실패', status, JSON.stringify({ code })).message
    render(createElement(ReferenceSubmissionForm, { onSubmitted: vi.fn() }))

    expect(screen.getByRole('alert').textContent).toContain(message)
    expect(screen.getByRole('link', { name: '요금제 확인' }).getAttribute('href')).toBe('/pricing')
    expect(screen.getByRole('alert').textContent).not.toContain(code)
  })

  it.each([
    ['PLAN003', '요금제 상태가 확인되면 다시 이용할 수 있어요. 잠시 후 확인해 주세요.'],
    ['PLAN004', '같은 요청을 바로 다시 보내기 전에 목록에서 작업 상태를 확인해 주세요.'],
  ])('shows retry guidance without an upgrade link for %s', (code, message) => {
    mocks.submitError = new ServiceResponseError('레퍼런스 분석 요청 실패', 409, JSON.stringify({ code })).message
    render(createElement(ReferenceSubmissionForm, { onSubmitted: vi.fn() }))

    expect(screen.getByRole('alert').textContent).toContain(message)
    expect(screen.queryByRole('link', { name: '요금제 확인' })).toBeNull()
    expect(screen.getByRole('alert').textContent).not.toContain(code)
  })

  it('submits a TikTok URL and reports submission lifecycle callbacks', async () => {
    const onSubmitted = vi.fn()
    const onSubmittingChange = vi.fn()
    render(createElement(ReferenceSubmissionForm, { onSubmitted, onSubmittingChange }))

    fireEvent.change(screen.getByRole('textbox', { name: /레퍼런스 URL/ }), {
      target: { value: 'https://vm.tiktok.com/abc/' },
    })
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 분석' }))

    await waitFor(() => expect(mocks.submit).toHaveBeenCalledWith({
      sourceUrl: 'https://vm.tiktok.com/abc/',
      title: null,
      categoryIds: [],
      memo: null,
    }))
    expect(onSubmittingChange.mock.calls).toEqual([[true], [false]])
    expect(onSubmitted).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000010')
    expect(screen.queryByText('현재 틱톡은 불가능해요')).toBeNull()
    expect(screen.getByRole('textbox', { name: /레퍼런스 URL/ }).getAttribute('placeholder')).toBe('YouTube Shorts, Instagram Reels, TikTok URL')
  })

  it('shows the URL as required and keeps additional information collapsed initially', () => {
    render(createElement(ReferenceSubmissionForm, { onSubmitted: vi.fn() }))

    expect(screen.getByText('*').className).toContain('text-orange-400')
    expect(screen.getByRole('button', { name: '추가 정보 - 제목, 카테고리, 메모' }).getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByPlaceholderText('레퍼런스 이름')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '추가 정보 - 제목, 카테고리, 메모' }))
    expect(screen.getByRole('button', { name: '추가 정보 - 제목, 카테고리, 메모' }).getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByPlaceholderText('레퍼런스 이름')).toBeTruthy()
    expect(screen.getByText('프로젝트 목록에 표시돼요')).toBeTruthy()
    expect(screen.getByText('비워두면 원본 제목·설명의 첫 줄을 사용해요. 직접 입력한 제목이 우선해요.')).toBeTruthy()
    expect(screen.getByText('프로젝트를 분류하고 필터링해요')).toBeTruthy()
    expect(screen.getByText('프로젝트 목록에 함께 표시돼요')).toBeTruthy()
  })

  it('submits one canonical UUID-only request and reports the created analysis id', async () => {
    const onSubmitted = vi.fn()
    render(createElement(ReferenceSubmissionForm, { onSubmitted }))

    fireEvent.change(screen.getByRole('textbox', { name: /레퍼런스 URL/ }), { target: { value: ' https://example.com/video ' } })
    fireEvent.click(screen.getByRole('button', { name: '추가 정보 - 제목, 카테고리, 메모' }))
    fireEvent.change(screen.getByPlaceholderText('레퍼런스 이름'), { target: { value: ' 제품 소개 ' } })
    fireEvent.click(screen.getByRole('button', { name: '카테고리' }))
    fireEvent.click(screen.getByRole('checkbox', { name: '제품 소개' }))
    fireEvent.change(screen.getByRole('textbox', { name: '메모' }), { target: { value: '  메모  ' } })
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 분석' }))

    await waitFor(() => expect(mocks.submit).toHaveBeenCalledWith({
      sourceUrl: 'https://example.com/video',
      title: '제품 소개',
      categoryIds: ['00000000-0000-4000-8000-000000000001'],
      memo: '메모',
    }))
    expect(onSubmitted).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000010')
    expect(screen.queryByLabelText('카테고리 ID')).toBeNull()
    expect(screen.queryByPlaceholderText('여러 개는 쉼표로 구분')).toBeNull()
  })

  it('submits with only a URL when no category is selected', async () => {
    render(createElement(ReferenceSubmissionForm, { onSubmitted: vi.fn() }))
    fireEvent.change(screen.getByRole('textbox', { name: /레퍼런스 URL/ }), { target: { value: 'https://example.com/video' } })
    fireEvent.click(screen.getByRole('button', { name: '추가 정보 - 제목, 카테고리, 메모' }))
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 분석' }))

    await waitFor(() => expect(mocks.submit).toHaveBeenCalledWith({
      sourceUrl: 'https://example.com/video',
      title: null,
      categoryIds: [],
      memo: null,
    }))
  })

  it('keeps category creation outside the single analysis form', async () => {
    const { container } = render(createElement(ReferenceSubmissionForm, { onSubmitted: vi.fn() }))
    fireEvent.click(screen.getByRole('button', { name: '추가 정보 - 제목, 카테고리, 메모' }))
    fireEvent.click(screen.getByRole('button', { name: '카테고리' }))
    fireEvent.click(screen.getByRole('button', { name: '+ 카테고리 추가하기' }))
    expect(container.querySelector('form form')).toBeNull()

    const input = screen.getByRole('textbox', { name: '카테고리 이름' })
    fireEvent.change(input, { target: { value: '새 카테고리' } })
    fireEvent.click(screen.getByRole('button', { name: '생성' }))

    await waitFor(() => expect(mocks.createCategory).toHaveBeenCalledWith('새 카테고리'))
    expect(mocks.submit).not.toHaveBeenCalled()
  })

  it('opens categories without updating the parent during child rendering', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    render(createElement(ReferenceSubmissionForm, { onSubmitted: vi.fn() }))

    fireEvent.click(screen.getByRole('button', { name: '추가 정보 - 제목, 카테고리, 메모' }))
    fireEvent.click(screen.getByRole('button', { name: '카테고리' }))

    expect(consoleError.mock.calls.flat().join(' ')).not.toContain('Cannot update a component')
    consoleError.mockRestore()
  })

  it('keeps entered values when submission returns an error', async () => {
    mocks.submit.mockImplementationOnce(async () => {
      mocks.submitError = '분석 요청에 실패했습니다.'
      return null
    })
    const view = render(createElement(ReferenceSubmissionForm, {
      initialValues: {
        sourceUrl: 'https://example.com/video',
        title: '제품 소개',
        categoryIds: ['00000000-0000-4000-8000-000000000001'],
        memo: '메모',
      },
      onSubmitted: vi.fn(),
    }))

    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 분석' }))
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledOnce())
    view.rerender(createElement(ReferenceSubmissionForm, {
      initialValues: {
        sourceUrl: 'https://example.com/video',
        title: '제품 소개',
        categoryIds: ['00000000-0000-4000-8000-000000000001'],
        memo: '메모',
      },
      onSubmitted: vi.fn(),
    }))

    expect(screen.getByDisplayValue('https://example.com/video')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '추가 정보 - 제목, 카테고리, 메모' }))
    expect(screen.getByDisplayValue('제품 소개')).toBeTruthy()
    expect(screen.getByDisplayValue('메모')).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toContain('분석 요청에 실패했습니다.')
  })
})
