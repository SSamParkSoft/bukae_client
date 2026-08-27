// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ReferenceActionSidebar } from './ReferenceActionSidebar'

afterEach(cleanup)

describe('ReferenceActionSidebar', () => {
  it('exposes only local interpretation copy and no report or unlock action', () => {
    render(createElement(ReferenceActionSidebar, {
      projection: { integratedInterpretations: ['첫 번째 해석', '두 번째 해석'] },
      onOpenSubmissionModal: vi.fn(),
      submissionTriggerRef: { current: null },
    }))

    fireEvent.click(screen.getByRole('button', { name: '해석 복사하기' }))
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(document.querySelector('pre')?.textContent).toBe('첫 번째 해석\n\n두 번째 해석')
    expect(screen.queryByLabelText('레퍼런스 리포트 생성하기')).toBeNull()
    expect(screen.queryByText(/크레딧/)).toBeNull()
  })
})
