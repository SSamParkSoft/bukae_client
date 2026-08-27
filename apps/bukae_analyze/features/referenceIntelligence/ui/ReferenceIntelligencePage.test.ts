// @vitest-environment jsdom

import { createElement } from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'

const mocks = vi.hoisted(() => ({ searchParams: new URLSearchParams(), push: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }), useSearchParams: () => mocks.searchParams }))
vi.mock('@/components/loading/AnalysisLoadingOverlay', () => ({ AnalysisLoadingOverlay: () => null }))
vi.mock('./ReferenceSubmissionModal', () => ({ ReferenceSubmissionModal: () => null }))
vi.mock('./ReferenceEmbed', () => ({ ReferenceEmbed: () => createElement('div') }))
vi.mock('../hooks/useReferenceIntelligence', () => ({
  useReferenceIntelligence: () => ({ status: ReferenceAnalysisStatusResponseSchema.parse(basicResponse), result: basicResponse.result, error: null }),
  useCommonReferenceIntelligence: () => ({ status: null, result: null, thumbnailMosaic: [], error: null }),
  useReferenceHistory: () => ({ history: { items: [] }, isLoading: false }),
}))

import { ReferenceIntelligencePage } from './ReferenceIntelligencePage'

describe('ReferenceIntelligencePage', () => {
  it('shows the v3 local-copy action and hides report/PDF artifact actions', () => {
    mocks.searchParams = new URLSearchParams(`referenceAnalysisId=${basicResponse.referenceAnalysisId}`)
    render(createElement(ReferenceIntelligencePage))
    expect(screen.getByLabelText('해석 복사하기')).toBeTruthy()
    expect(screen.queryByLabelText('레퍼런스 리포트 생성하기')).toBeNull()
  })
})
