// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { AnalyzeHomeBenchmarkSubmission } from './AnalyzeHomeBenchmarkSubmission'

afterEach(cleanup)

describe('AnalyzeHomeBenchmarkSubmission', () => {
  it('exposes only the reference intelligence entrypoint', () => {
    render(createElement(AnalyzeHomeBenchmarkSubmission))

    const entrypoint = screen.getByRole('link', {
      name: '레퍼런스 인텔리전스로 분석 시작하기',
    })
    expect(entrypoint.getAttribute('href')).toBe('/reference')
    expect(screen.queryByText('홈 URL 입력 화면')).toBeNull()
    expect(screen.queryByRole('form')).toBeNull()
  })
})
