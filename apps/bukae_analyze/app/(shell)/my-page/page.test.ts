// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/features/creditAccount/ui/CreditAccountSection', () => ({
  CreditAccountSection: () => createElement('section', null, '크레딧 계정 영역'),
}))
vi.mock('@/features/projectHistory/ui/ProjectHistoryList', () => ({
  ProjectHistoryList: () => createElement('section', null, '프로젝트 히스토리 영역'),
}))

import MyPage from './page'

afterEach(() => cleanup())

describe('MyPage', () => {
  it('places the independent credit account section above project history', () => {
    render(createElement(MyPage))

    const account = screen.getByText('크레딧 계정 영역')
    const history = screen.getByText('프로젝트 히스토리 영역')
    expect(account.compareDocumentPosition(history) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

