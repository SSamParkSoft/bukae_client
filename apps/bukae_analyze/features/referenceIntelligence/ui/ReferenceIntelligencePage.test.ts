// @vitest-environment jsdom

import { createElement, type ComponentProps } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import { ServiceResponseError } from '@/lib/services/apiError'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import completedIdeation from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-completed.json'
import type { ReferenceIdeation } from '@/lib/types/domain/referenceIdeation'
import type { useReferenceIdeation } from '../hooks/useReferenceIdeation'
import type { ReferenceIdeationActionSidebar } from './ReferenceIdeationActionSidebar'

const mocks = vi.hoisted(() => ({ searchParams: new URLSearchParams(), push: vi.fn(), individualPollingError: false, completedReadError: false, individualFailureCode: null as string | null, ideation: vi.fn<() => ReturnType<typeof useReferenceIdeation>>(() => ({ status: null, result: null, error: null, isPolling: false, canReanalyze: false, isReanalyzing: false, actionError: null, reanalyze: vi.fn(), refresh: vi.fn() })), sidebar: vi.fn<(props: ComponentProps<typeof ReferenceIdeationActionSidebar>) => null>(() => null) }))
vi.mock('../hooks/useReferenceIdeation', () => ({ useReferenceIdeation: mocks.ideation }))
vi.mock('./ReferenceIdeationActionSidebar', () => ({ ReferenceIdeationActionSidebar: mocks.sidebar }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }), useSearchParams: () => mocks.searchParams }))
vi.mock('@/components/loading/AnalysisLoadingOverlay', () => ({ AnalysisLoadingOverlay: () => null }))
vi.mock('./ReferenceSubmissionModal', () => ({ ReferenceSubmissionModal: ({ open, onClose }: { open: boolean; onClose: () => void }) => open ? createElement('div', { role: 'dialog', 'aria-label': '새 분석 입력' }, createElement('button', { type: 'button', onClick: onClose }, '입력 닫기')) : null }))
vi.mock('./ReferenceEmbed', async (importOriginal) => ({ ...await importOriginal<typeof import('./ReferenceEmbed')>(), ReferenceEmbed: () => createElement('div') }))
vi.mock('./ReferenceActionSidebar', () => ({
  ReferenceActionSidebar: () => createElement('div', null,
    createElement('button', { 'aria-label': '프롬프트 만들기' }),
    createElement('button', { 'aria-label': '레퍼런스 리포트 생성하기' }))
}))
vi.mock('../hooks/useReferenceIntelligence', () => ({
  useReferenceIntelligence: () => mocks.individualFailureCode
    ? { status: { ...ReferenceAnalysisStatusResponseSchema.parse(basicResponse), status: 'FAILED', result: null, failure: { code: mocks.individualFailureCode, message: 'RAW_PROVIDER_SECRET', retryable: false } }, result: null, error: null, refresh: vi.fn() }
    : mocks.individualPollingError
    ? { status: { ...ReferenceAnalysisStatusResponseSchema.parse(basicResponse), status: 'ANALYZING', result: null }, result: null, error: new Error('poll failed'), refresh: vi.fn() }
    : { status: ReferenceAnalysisStatusResponseSchema.parse(basicResponse), result: basicResponse.result, error: mocks.completedReadError ? new TypeError('Failed to fetch') : null, refresh: vi.fn() },
  useCommonReferenceIntelligence: () => ({ status: null, result: null, sourceIds: [], previewSources: [], error: null }),
  useReferenceHistory: () => ({ history: { items: [] }, isLoading: false }),
}))

import { ReferenceIntelligencePage } from './ReferenceIntelligencePage'

afterEach(() => {
  cleanup()
  mocks.ideation.mockReset()
  mocks.ideation.mockReturnValue({ status: null, result: null, error: null, isPolling: false, canReanalyze: false, isReanalyzing: false, actionError: null, reanalyze: vi.fn(), refresh: vi.fn() })
  mocks.sidebar.mockClear()
  mocks.individualFailureCode = null
  mocks.individualPollingError = false
  mocks.completedReadError = false
  vi.restoreAllMocks()
})

describe('ReferenceIntelligencePage', () => {
  it.each([
    ['SOURCE_AGE_RESTRICTED', '연령 제한이 없는 공개 영상 링크를 사용해 주세요.'],
    ['SOURCE_ACCESS_RESTRICTED', '비공개이거나 접근이 제한된 영상이에요. 공개된 다른 영상 링크를 사용해 주세요.'],
  ])('renders safe desktop copy for %s', (code, message) => {
    mocks.individualFailureCode = code
    mocks.searchParams = new URLSearchParams(`referenceAnalysisId=${basicResponse.referenceAnalysisId}`)
    render(createElement(ReferenceIntelligencePage))
    expect(screen.getByRole('alert').textContent).toContain(message)
    expect(screen.queryByText(/RAW_PROVIDER_SECRET/)).toBeNull()
    expect(screen.queryByRole('button', { name: '다시 분석하기' })).toBeNull()
    expect(screen.getAllByRole('button', { name: '레퍼런스 분석' })).toHaveLength(1)
  })

  it('keeps prompt and report artifact actions for V3 results', () => {
    mocks.searchParams = new URLSearchParams(`referenceAnalysisId=${basicResponse.referenceAnalysisId}`)
    render(createElement(ReferenceIntelligencePage))
    expect(screen.getByLabelText('프롬프트 만들기')).toBeTruthy()
    expect(screen.getByLabelText('레퍼런스 리포트 생성하기')).toBeTruthy()
  })

  it('resets tabs, scroll and disclosures when switching to another analysis', () => {
    mocks.searchParams = new URLSearchParams(`referenceAnalysisId=${basicResponse.referenceAnalysisId}`)
    const view = render(createElement(ReferenceIntelligencePage))
    const analysisTab = screen.getByRole('tab', { name: '분석' })
    const analysisPanel = document.getElementById(analysisTab.getAttribute('aria-controls')!)!
    fireEvent.click(screen.getByRole('button', { name: /사용된 스크립트/ }))
    analysisPanel.scrollTop = 200
    fireEvent.scroll(analysisPanel)
    fireEvent.click(screen.getByRole('tab', { name: '전체 스크립트' }))
    mocks.searchParams = new URLSearchParams('referenceAnalysisId=another-analysis')
    view.rerender(createElement(ReferenceIntelligencePage))
    const newAnalysisTab = screen.getByRole('tab', { name: '분석' })
    expect(newAnalysisTab.getAttribute('aria-selected')).toBe('true')
    expect(document.getElementById(newAnalysisTab.getAttribute('aria-controls')!)!.scrollTop).toBe(0)
    expect(screen.getByRole('button', { name: /사용된 스크립트/ }).getAttribute('aria-expanded')).toBe('false')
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
    const refresh = vi.fn()
    mocks.ideation.mockReturnValue({ status: item, result: item.result, error: null, isPolling: false, canReanalyze: false, isReanalyzing: false, actionError: null, reanalyze: vi.fn(), refresh })
    mocks.searchParams = new URLSearchParams(`referenceIdeationId=${item.referenceIdeationId}`)
    const { rerender } = render(createElement(ReferenceIntelligencePage))
    rerender(createElement(ReferenceIntelligencePage))
    expect(mocks.sidebar.mock.calls[0]?.[0]).toMatchObject({ ideation: item, onResourceRefresh: refresh })
    expect(consoleError.mock.calls.filter((args) => args.some((value) => String(value).includes('Encountered two children with the same key')))).toEqual([])
  })

  it.each(['query-error', 'FAILED', 'EXPIRED'])('centers the %s ideation error in the shared page frame', (failure) => {
    const item = { ...completedIdeation, status: failure, result: null } as ReferenceIdeation
    mocks.ideation.mockReturnValue({ status: failure === 'query-error' ? null : item, result: null, error: failure === 'query-error' ? new Error('network') : null, isPolling: false, canReanalyze: false, isReanalyzing: false, actionError: null, reanalyze: vi.fn(), refresh: vi.fn() })
    mocks.searchParams = new URLSearchParams(`referenceIdeationId=${completedIdeation.referenceIdeationId}`)
    render(createElement(ReferenceIntelligencePage))
    expect(screen.getByRole('alert').closest('[data-page-state]')).not.toBeNull()
  })

  it.each(['QUEUED', 'ANALYZING', 'PERSISTING'] as const)('keeps the %s ideation loading actions available outside the page-state layout', (status) => {
    const item = { ...completedIdeation, status, result: null } as ReferenceIdeation
    mocks.ideation.mockReturnValue({ status: item, result: null, error: null, isPolling: true, canReanalyze: false, isReanalyzing: false, actionError: null, reanalyze: vi.fn(), refresh: vi.fn() })
    mocks.searchParams = new URLSearchParams(`referenceIdeationId=${item.referenceIdeationId}`)
    const { container } = render(createElement(ReferenceIntelligencePage))
    expect(container.querySelector('[data-page-state]')).toBeNull()
    expect(container.querySelector('.relative.min-h-\\[520px\\]')).not.toBeNull()
    expect(screen.getByRole('button', { name: '레퍼런스 분석' })).toBeTruthy()
    expect(screen.getByRole('link', { name: '내 프로젝트 보기' }).getAttribute('href')).toBe('/projects')
  })

  it('does not cover the centered error with a stale polling panel after a failed lookup', () => {
    mocks.individualPollingError = true
    mocks.searchParams = new URLSearchParams(`referenceAnalysisId=${basicResponse.referenceAnalysisId}`)
    const { container } = render(createElement(ReferenceIntelligencePage))
    expect(screen.getByRole('alert').closest('[data-page-state]')).not.toBeNull()
    expect(container.querySelector('.relative.min-h-\\[520px\\]')).toBeNull()
    expect(screen.getByRole('button', { name: '레퍼런스 분석' }).closest('[data-page-state]')).toBeNull()
    expect(screen.getByRole('link', { name: '목록으로' }).getAttribute('href')).toBe('/projects')
  })
  it('submits allowed ideation recovery and moves to the accepted new ID', async () => {
    const item = { ...completedIdeation, status: 'FAILED', result: null } as ReferenceIdeation
    const reanalyze = vi.fn().mockResolvedValue('replacement')
    mocks.ideation.mockReturnValue({ status: item, result: null, error: null, isPolling: false, refresh: vi.fn(), canReanalyze: true, isReanalyzing: false, actionError: null, reanalyze })
    mocks.searchParams = new URLSearchParams(`referenceIdeationId=${item.referenceIdeationId}`)
    render(createElement(ReferenceIntelligencePage))
    fireEvent.click(screen.getByRole('button', { name: '다시 기획하기' }))
    await vi.waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/reference?referenceIdeationId=replacement'))
    expect(reanalyze).toHaveBeenCalledTimes(1)
  })

  it('retains completed results and artifact actions after a same-ID refresh failure', () => {
    mocks.completedReadError = true
    mocks.searchParams = new URLSearchParams(`referenceAnalysisId=${basicResponse.referenceAnalysisId}`)
    render(createElement(ReferenceIntelligencePage))
    expect(screen.getByRole('alert').textContent).toContain('최신 상태를 확인하지 못했어요')
    expect(screen.getByLabelText('프롬프트 만들기')).toBeTruthy()
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: '결과를 가져오지 못했어요' })).toBeNull()
  })

  it('defers a late recovery plan rejection until the open input dialog closes', async () => {
    const item = { ...completedIdeation, status: 'FAILED', result: null } as ReferenceIdeation
    const reanalyze = vi.fn().mockResolvedValue(null)
    const recovery = { status: item, result: null, error: null, isPolling: false, refresh: vi.fn(), canReanalyze: true, isReanalyzing: false, actionError: null as unknown, reanalyze }
    mocks.ideation.mockReturnValue(recovery)
    mocks.searchParams = new URLSearchParams(`referenceIdeationId=${item.referenceIdeationId}`)
    const view = render(createElement(ReferenceIntelligencePage))
    const recoveryButton = screen.getByRole('button', { name: '다시 기획하기' })
    recoveryButton.focus()
    fireEvent.click(recoveryButton)
    mocks.ideation.mockReturnValue({ ...recovery, isReanalyzing: true })
    view.rerender(createElement(ReferenceIntelligencePage))
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 분석' }))
    mocks.ideation.mockReturnValue({ ...recovery, actionError: new ServiceResponseError('create', 403, '{"code":"PLAN001"}') })
    view.rerender(createElement(ReferenceIntelligencePage))
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(screen.getByRole('dialog', { name: '새 분석 입력' })).toBeTruthy()
    expect(screen.queryByRole('dialog', { name: 'Beta 체험을 모두 사용했어요' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '입력 닫기' }))
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(screen.getByRole('dialog', { name: 'Beta 체험을 모두 사용했어요' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '요금제 안내 닫기' }))
    await vi.waitFor(() => expect(document.activeElement).toBe(recoveryButton))
  })

})
