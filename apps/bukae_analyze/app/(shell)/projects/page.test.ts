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
  it('renders the combined analysis history surface', () => {
    render(createElement(ProjectsPage))

    expect(screen.getByText('완료 프로젝트 목록 영역')).toBeTruthy()
    expect(screen.queryByText('크레딧 계정 영역')).toBeNull()
  })

  it('does not render the route footer in the gallery', () => {
    render(createElement(ProjectsPage))

    expect(screen.queryByRole('contentinfo')).toBeNull()
  })
})
