// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import response from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-completed.json'
import type { ReferenceIdeation } from '@/lib/types/domain/referenceIdeation'
import { ReferenceIdeationView } from './ReferenceIdeationView'

const ideation = response as ReferenceIdeation

afterEach(cleanup)

describe('ReferenceIdeationView', () => {
  it('switches the topic-linked idea and moves the previous video to the candidates', () => {
    render(createElement(ReferenceIdeationView, { ideation }))
    const transfer = screen.getByRole('region', { name: '선택한 레퍼런스 기획' })
    const shared = screen.getByRole('region', { name: '공통 원리로 확장한 기획' })
    expect(within(transfer).getByRole('heading', { name: '주제 전환' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 B 선택' }))
    expect(within(transfer).getByRole('heading', { name: '주제 전환2' })).toBeTruthy()
    expect(within(transfer).queryByText('주제 전환', { exact: true })).toBeNull()
    expect(screen.getByRole('button', { name: '레퍼런스 A 선택' })).toBeTruthy()
    expect(screen.getByRole('region', { name: '공통 원리로 확장한 기획' })).toBe(shared)
    expect(within(shared).getByRole('heading', { name: '프레임워크' })).toBeTruthy()
    expect(within(shared).getByRole('heading', { name: '포맷' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 A 선택' }))
    expect(within(transfer).getByRole('heading', { name: '주제 전환' })).toBeTruthy()
  })

  it('shows every idea field after expanding and supports missing embed metadata', () => {
    render(createElement(ReferenceIdeationView, { ideation }))
    screen.getAllByRole('button', { name: '자세히 보기' }).forEach((button) => fireEvent.click(button))
    const selectedAndSharedIdeas = ideation.result!.ideas.filter((_, index) => index !== 1)
    function checkText(value: unknown, key = '') {
      if (['type', 'topicSourceId', 'styleSourceId'].includes(key)) return
      if (typeof value === 'string') expect(screen.getAllByText(value, { exact: true }).length).toBeGreaterThan(0)
      else if (Array.isArray(value)) value.forEach((item) => checkText(item))
      else if (value && typeof value === 'object') Object.entries(value).forEach(([name, item]) => checkText(item, name))
    }
    selectedAndSharedIdeas.forEach((idea) => checkText(idea))
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 B 선택' }))
    expect(screen.getByText('영상 미리보기를 사용할 수 없습니다.')).toBeTruthy()
    expect(screen.getByRole('link', { name: '레퍼런스 B 원본 보기' }).getAttribute('href')).toBe('https://example.com/b')
  })

  it('keeps the requested summaries visible and expands each section independently', async () => {
    render(createElement(ReferenceIdeationView, { ideation }))
    const transfer = screen.getByRole('region', { name: '선택한 레퍼런스 기획' })
    const shared = screen.getByRole('region', { name: '공통 원리로 확장한 기획' })
    expect(within(transfer).getByText('방향')).toBeTruthy()
    expect(within(transfer).queryByText('설명')).toBeNull()
    expect(within(shared).getByText('구조')).toBeTruthy()
    expect(within(shared).getByText('원리')).toBeTruthy()
    expect(within(shared).queryByText('A 적용')).toBeNull()
    expect(within(shared).queryByText('새 포맷')).toBeNull()

    const transferButton = within(transfer).getByRole('button', { name: '자세히 보기' })
    const [frameworkButton, formatButton] = within(shared).getAllByRole('button', { name: '자세히 보기' })
    expect(transferButton.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(transferButton)
    expect(within(transfer).getByText('설명')).toBeTruthy()
    expect(transferButton.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(frameworkButton)
    expect(within(shared).getByText('A 적용')).toBeTruthy()
    expect(within(shared).queryByText('새 포맷')).toBeNull()
    fireEvent.click(formatButton)
    expect(within(shared).getByText('새 포맷')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 B 선택' }))
    expect(within(transfer).queryByText('설명2')).toBeNull()
    expect(within(shared).getByText('A 적용')).toBeTruthy()
    expect(within(shared).getByText('새 포맷')).toBeTruthy()
    fireEvent.click(frameworkButton)
    await waitFor(() => expect(within(shared).queryByText('A 적용')).toBeNull())
    expect(within(shared).getByText('구조')).toBeTruthy()
    expect(within(shared).getByText('새 포맷')).toBeTruthy()
    fireEvent.click(formatButton)
    await waitFor(() => expect(within(shared).queryByText('새 포맷')).toBeNull())
    expect(within(shared).getByText('원리')).toBeTruthy()
  })
  it('ignores old stored thumbnails when an embed is missing or blocked', async () => {
    const withOldThumbnails: ReferenceIdeation = {
      ...ideation,
      sources: [{ ...ideation.sources[0], thumbnailUrl: 'https://storage.test/obsolete.jpg' }, { ...ideation.sources[1], thumbnailUrl: 'https://storage.test/obsolete.jpg' }],
    }
    const { container } = render(createElement(ReferenceIdeationView, { ideation: withOldThumbnails }))
    const player = screen.getByTitle('레퍼런스 A 영상')
    fireEvent.error(player)
    expect(container.querySelector('img')).toBeNull()
    await waitFor(() => expect(screen.getByText('영상 미리보기를 사용할 수 없습니다.')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 B 선택' }))
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByText('영상 미리보기를 사용할 수 없습니다.')).toBeTruthy()
  })

})
