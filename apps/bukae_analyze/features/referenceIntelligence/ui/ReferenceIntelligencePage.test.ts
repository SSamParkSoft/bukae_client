// @vitest-environment jsdom

import { createElement, type ComponentProps } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import completedIdeation from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-completed.json'
import type { ReferenceIdeation } from '@/lib/types/domain/referenceIdeation'
import type { useReferenceIdeation } from '../hooks/useReferenceIdeation'
import type { ReferenceIdeationActionSidebar } from './ReferenceIdeationActionSidebar'

const mocks = vi.hoisted(() => ({ searchParams: new URLSearchParams(), push: vi.fn(), individualPollingError: false, ideation: vi.fn<() => ReturnType<typeof useReferenceIdeation>>(() => ({ status: null, result: null, error: null, isPolling: false, updateEntitlements: vi.fn() })), sidebar: vi.fn<(props: ComponentProps<typeof ReferenceIdeationActionSidebar>) => null>(() => null) }))
vi.mock('../hooks/useReferenceIdeation', () => ({ useReferenceIdeation: mocks.ideation }))
vi.mock('./ReferenceIdeationActionSidebar', () => ({ ReferenceIdeationActionSidebar: mocks.sidebar }))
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
  useReferenceIntelligence: () => mocks.individualPollingError
    ? { status: { ...ReferenceAnalysisStatusResponseSchema.parse(basicResponse), status: 'ANALYZING', result: null }, result: null, error: new Error('poll failed'), updateEntitlements: vi.fn() }
    : { status: ReferenceAnalysisStatusResponseSchema.parse(basicResponse), result: basicResponse.result, error: null, updateEntitlements: vi.fn() },
  useCommonReferenceIntelligence: () => ({ status: null, result: null, thumbnailMosaic: [], error: null }),
  useReferenceHistory: () => ({ history: { items: [] }, isLoading: false }),
}))

import { ReferenceIntelligencePage } from './ReferenceIntelligencePage'

afterEach(() => {
  cleanup()
  mocks.ideation.mockReset()
  mocks.ideation.mockReturnValue({ status: null, result: null, error: null, isPolling: false, updateEntitlements: vi.fn() })
  mocks.sidebar.mockClear()
  mocks.individualPollingError = false
  vi.restoreAllMocks()
})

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

  it('renders completed ideation and its sidebar with unique sibling keys across updates', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const item = completedIdeation as ReferenceIdeation
    const updateEntitlements = vi.fn()
    mocks.ideation.mockReturnValue({ status: item, result: item.result, error: null, isPolling: false, updateEntitlements })
    mocks.searchParams = new URLSearchParams(`referenceIdeationId=${item.referenceIdeationId}`)
    const { rerender } = render(createElement(ReferenceIntelligencePage))
    rerender(createElement(ReferenceIntelligencePage))
    expect(mocks.sidebar.mock.calls[0]?.[0]).toMatchObject({ ideation: item, onArtifactUnlocked: updateEntitlements })
    expect(consoleError.mock.calls.filter((args) => args.some((value) => String(value).includes('Encountered two children with the same key')))).toEqual([])
  })

  it.each(['query-error', 'FAILED', 'EXPIRED'])('centers the %s ideation error in the shared page frame', (failure) => {
    const item = { ...completedIdeation, status: failure, result: null } as ReferenceIdeation
    mocks.ideation.mockReturnValue({ status: failure === 'query-error' ? null : item, result: null, error: failure === 'query-error' ? new Error('network') : null, isPolling: false, updateEntitlements: vi.fn() })
    mocks.searchParams = new URLSearchParams(`referenceIdeationId=${completedIdeation.referenceIdeationId}`)
    render(createElement(ReferenceIntelligencePage))
    expect(screen.getByRole('alert').closest('[data-page-state]')).not.toBeNull()
  })

  it('keeps the analysis polling panel outside the new page-state layout', () => {
    const item = { ...completedIdeation, status: 'ANALYZING', result: null } as ReferenceIdeation
    mocks.ideation.mockReturnValue({ status: item, result: null, error: null, isPolling: true, updateEntitlements: vi.fn() })
    mocks.searchParams = new URLSearchParams(`referenceIdeationId=${item.referenceIdeationId}`)
    const { container } = render(createElement(ReferenceIntelligencePage))
    expect(container.querySelector('[data-page-state]')).toBeNull()
    expect(container.querySelector('.relative.min-h-\\[520px\\]')).not.toBeNull()
  })

  it('does not cover the centered error with a stale polling panel after a failed lookup', () => {
    mocks.individualPollingError = true
    mocks.searchParams = new URLSearchParams(`referenceAnalysisId=${basicResponse.referenceAnalysisId}`)
    const { container } = render(createElement(ReferenceIntelligencePage))
    expect(screen.getByRole('alert').closest('[data-page-state]')).not.toBeNull()
    expect(container.querySelector('.relative.min-h-\\[520px\\]')).toBeNull()
    expect(screen.getByRole('button', { name: '추가 레퍼런스 분석하기' }).closest('[data-page-state]')).not.toBeNull()
    expect(screen.getByRole('link', { name: '내 프로젝트 보기' }).getAttribute('href')).toBe('/projects')
  })
})
