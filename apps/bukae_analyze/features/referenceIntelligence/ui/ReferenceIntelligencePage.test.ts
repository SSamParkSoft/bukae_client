// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'

const mocks = vi.hoisted(() => ({ searchParams: new URLSearchParams(), push: vi.fn(), ideation: vi.fn(() => ({ status: null, result: null, error: null, isPolling: false })) }))
vi.mock('../hooks/useReferenceIdeation', () => ({ useReferenceIdeation: mocks.ideation }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }), useSearchParams: () => mocks.searchParams }))
vi.mock('@/components/loading/AnalysisLoadingOverlay', () => ({ AnalysisLoadingOverlay: () => null }))
vi.mock('./ReferenceSubmissionModal', () => ({ ReferenceSubmissionModal: () => null }))
vi.mock('./ReferenceEmbed', () => ({ ReferenceEmbed: () => createElement('div') }))
vi.mock('./ReferenceActionSidebar', () => ({
  ReferenceActionSidebar: () => createElement('div', null,
    createElement('button', { 'aria-label': '프롬프트 만들기' }),
    createElement('button', { 'aria-label': '레퍼런스 리포트 생성하기' }))
}))
vi.mock('../hooks/useReferenceIntelligence', () => ({
  useReferenceIntelligence: () => ({ status: ReferenceAnalysisStatusResponseSchema.parse(basicResponse), result: basicResponse.result, error: null, updateEntitlements: vi.fn() }),
  useCommonReferenceIntelligence: () => ({ status: null, result: null, thumbnailMosaic: [], error: null }),
  useReferenceHistory: () => ({ history: { items: [] }, isLoading: false }),
}))

import { ReferenceIntelligencePage } from './ReferenceIntelligencePage'

afterEach(() => { cleanup(); mocks.ideation.mockClear() })

describe('ReferenceIntelligencePage', () => {
  it('keeps prompt and report artifact actions for V3 results', () => {
    mocks.searchParams = new URLSearchParams(`referenceAnalysisId=${basicResponse.referenceAnalysisId}`)
    render(createElement(ReferenceIntelligencePage))
    expect(screen.getByLabelText('프롬프트 만들기')).toBeTruthy()
    expect(screen.getByLabelText('레퍼런스 리포트 생성하기')).toBeTruthy()
  })

  it('connects the new URL to its data hook without reusing the old result UI', () => {
    mocks.searchParams = new URLSearchParams('referenceIdeationId=new-ideation')
    render(createElement(ReferenceIntelligencePage))
    expect(mocks.ideation).toHaveBeenCalledWith('new-ideation')
    expect(screen.queryByLabelText('프롬프트 만들기')).toBeNull()
    expect(screen.queryByText('레퍼런스 숏폼 URL')).toBeNull()
  })
})
