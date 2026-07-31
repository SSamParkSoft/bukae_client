// @vitest-environment jsdom

import { createElement } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BenchmarkResultActionPanel } from './BenchmarkResultActionPanel'

vi.mock('./AdvancedGenerationPanel', () => ({
  AdvancedGenerationPanel: () => createElement('button', { type: 'button' }, '고급 기능'),
}))

describe('BenchmarkResultActionPanel', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders the approved action order and side-effect-free placeholder buttons', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    render(createElement(BenchmarkResultActionPanel, {
      projectId: 'project-a',
      benchmarkAnalysisId: 'benchmark-a',
    }))

    const buttons = screen.getAllByRole('button')
    expect(buttons.map((button) => button.textContent)).toEqual([
      '다른 레퍼런스와 비교',
      '이번 레퍼런스 프롬프트',
      '고급 기능',
    ])
    expect(buttons[0]?.hasAttribute('disabled')).toBe(false)
    expect(buttons[1]?.hasAttribute('disabled')).toBe(false)

    fireEvent.click(buttons[0]!)
    expect(screen.getByRole('status').textContent).toBe('다음 업데이트에서 제공됩니다')
    fireEvent.click(buttons[1]!)
    expect(screen.getByRole('status').textContent).toBe('다음 업데이트에서 제공됩니다')
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
