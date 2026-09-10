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
      resultPath: '/reference?referenceAnalysisId=00000000-0000-4000-8000-000000000001',
      analysisName: '레퍼런스 분석',
    }))

    expect(screen.getByRole('heading', { name: '분석이 완료됐어요' })).toBeTruthy()
    expect(screen.getByText('자세한 결과는 PC 웹에서 확인해주세요.')).toBeTruthy()
    expect(screen.getByRole('button', { name: '카카오톡으로 결과 링크 받기' })).toBeTruthy()
    expect(screen.getByRole('link', { name: '홈으로' }).getAttribute('href')).toBe('/')
  })

  it('keeps the PC handoff available when ideation fails', () => {
    render(createElement(ReferenceMobileStatus, {
      status: 'FAILED',
      resultPath: '/reference?referenceIdeationId=00000000-0000-4000-8000-000000000001',
      analysisName: '기획 인사이트',
    }))

    expect(screen.getByRole('heading', { name: '분석을 완료하지 못했어요' })).toBeTruthy()
    expect(screen.getByText('자세한 상태는 PC 웹에서 확인해주세요.')).toBeTruthy()
    expect(screen.getByRole('button', { name: '카카오톡으로 결과 링크 받기' })).toBeTruthy()
  })
})
