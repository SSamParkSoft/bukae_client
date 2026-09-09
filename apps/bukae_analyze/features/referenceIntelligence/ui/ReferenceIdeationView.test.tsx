// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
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

  it('shows every idea field without disclosures and supports missing embed metadata', () => {
    const { container } = render(createElement(ReferenceIdeationView, { ideation }))
    const selectedAndSharedIdeas = ideation.result!.ideas.filter((_, index) => index !== 1)
    function checkText(value: unknown, key = '') {
      if (['type', 'topicSourceId', 'styleSourceId'].includes(key)) return
      if (typeof value === 'string') expect(screen.getAllByText(value, { exact: true }).length).toBeGreaterThan(0)
      else if (Array.isArray(value)) value.forEach((item) => checkText(item))
      else if (value && typeof value === 'object') Object.entries(value).forEach(([name, item]) => checkText(item, name))
    }
    selectedAndSharedIdeas.forEach((idea) => checkText(idea))
    expect(container.querySelector('details')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 B 선택' }))
    expect(screen.getByText('영상 미리보기를 사용할 수 없습니다.')).toBeTruthy()
    expect(screen.getByRole('link', { name: '레퍼런스 B 원본 보기' }).getAttribute('href')).toBe('https://example.com/b')
  })
})
