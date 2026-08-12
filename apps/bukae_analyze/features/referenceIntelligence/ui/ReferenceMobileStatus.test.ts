// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ReferenceMobileStatus } from './ReferenceMobileStatus'

afterEach(cleanup)

describe('ReferenceMobileStatus', () => {
  it('keeps completed details behind a PC handoff on mobile', () => {
    render(createElement(ReferenceMobileStatus, {
      status: 'COMPLETED',
      failure: null,
      isMobile: true,
      referenceAnalysisId: '00000000-0000-4000-8000-000000000001',
    }))

    expect(screen.getByText('PC 웹에서 분석 결과를 확인해주세요')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'PC에서 결과 보기' }).getAttribute('href')).toBe('/reference?referenceAnalysisId=00000000-0000-4000-8000-000000000001')
  })

  it('does not add a mobile-only completion message on desktop', () => {
    const { container } = render(createElement(ReferenceMobileStatus, {
      status: 'COMPLETED',
      failure: null,
      isMobile: false,
      referenceAnalysisId: '00000000-0000-4000-8000-000000000001',
    }))

    expect(container.firstChild).toBeNull()
  })
})
