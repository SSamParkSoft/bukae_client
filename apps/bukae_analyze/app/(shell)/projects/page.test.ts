// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/features/projectHistory/ui/ProjectHistoryList', () => ({
  ProjectHistoryList: () => createElement('section', null, '완료 프로젝트 목록 영역'),
}))

import ProjectsPage from './page'

afterEach(() => cleanup())

describe('ProjectsPage', () => {
  it('renders only the completed project history surface', () => {
    render(createElement(ProjectsPage))

    expect(screen.getByRole('heading', { name: '내 프로젝트' })).toBeTruthy()
    expect(screen.getByText('완료 프로젝트 목록 영역')).toBeTruthy()
    expect(screen.queryByText('크레딧 계정 영역')).toBeNull()
  })

  it('keeps the footer after a viewport-sized flexible content region', () => {
    render(createElement(ProjectsPage))

    const footer = screen.getByRole('contentinfo')
    const page = footer.parentElement
    const content = page?.firstElementChild as HTMLElement

    expect(page?.className).toContain('flex')
    expect(page?.className).toContain('min-h-full')
    expect(page?.className).toContain('flex-col')
    expect(content.className).toContain('min-h-dvh')
    expect(content.className).toContain('flex-1')
    expect(footer.previousElementSibling).toBe(content)
    expect(page?.className).not.toMatch(/fixed|sticky|absolute/)
  })
})
