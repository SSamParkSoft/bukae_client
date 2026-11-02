// @vitest-environment jsdom
import { createElement, createRef, type ComponentProps } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ReferenceActionSidebar } from './ReferenceActionSidebar'

const mocks = vi.hoisted(() => ({ guide: vi.fn(), use: vi.fn(), copy: vi.fn(), refresh: vi.fn() }))
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }))
vi.mock('@/features/plan/hooks/useUserPlan', () => ({ useUserPlan: () => ({ data: { membershipState: 'ACTIVE' } }) }))
vi.mock('@/features/plan/ui/ProFeatureDialog', () => ({ ProFeatureDialog: () => null }))
vi.mock('@/lib/services/planQuery', () => ({ invalidateUserPlan: vi.fn() }))
vi.mock('@/lib/services/referencePlanningGuide', () => ({ getReferencePlanningGuide: mocks.guide }))
vi.mock('@/lib/services/referenceIntelligence', () => ({ useReferenceArtifact: mocks.use }))

type Props = ComponentProps<typeof ReferenceActionSidebar>
function props(overrides: Partial<Props> = {}): Props {
  return {
    referenceAnalysisId: 'A', promptAvailable: true, reportAvailable: false,
    onResourceRefresh: mocks.refresh, onOpenSubmissionModal: vi.fn(), submissionTriggerRef: createRef(),
    projection: { durationSec: 1, videoSummary: { content: '', flow: '', threeLineSummary: ['', '', ''] }, transcriptSegments: [], frameworkStages: [] },
    reportInput: {} as Props['reportInput'], ...overrides,
  }
}
function deferred() {
  let resolve!: (value: { version: string; instructions: string }) => void
  const promise = new Promise<{ version: string; instructions: string }>((done) => { resolve = done })
  return { promise, resolve }
}
beforeEach(() => {
  vi.clearAllMocks()
  mocks.guide.mockResolvedValue({ version: 'reference-analysis-planning-guide.v1', instructions: '서버 공통 지침' })
  mocks.use.mockResolvedValue({ referenceAnalysisId: 'A', artifactType: 'PROMPT', allowed: true })
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: mocks.copy } })
})
afterEach(cleanup)

describe('planning guide prompt flow', () => {
  it('loads guide on opening, records use only on copy, and copies server text plus analysis', async () => {
    render(createElement(ReferenceActionSidebar, props()))
    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))
    await screen.findByText(/서버 공통 지침/)
    expect(mocks.use).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: '복사하기' }))
    await waitFor(() => expect(mocks.copy).toHaveBeenCalledOnce())
    expect(mocks.use).toHaveBeenCalledWith('A', 'PROMPT', expect.any(String))
    expect(mocks.copy.mock.calls[0]![0]).toContain('서버 공통 지침\n\n## 레퍼런스 분석 자료')
  })

  it('shows fetch failure with retry and never exposes a local prompt', async () => {
    mocks.guide.mockRejectedValueOnce(new Error('offline'))
    render(createElement(ReferenceActionSidebar, props()))
    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))
    await screen.findByRole('alert')
    expect(screen.queryByRole('button', { name: '복사하기' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    await screen.findByText(/서버 공통 지침/)
    expect(mocks.guide).toHaveBeenCalledTimes(2)
  })

  it.each(['switch', 'disable', 'unmount', 'close'] as const)('ignores an old request after %s', async (change) => {
    const pending = deferred()
    mocks.guide.mockReturnValueOnce(pending.promise)
    const view = render(createElement(ReferenceActionSidebar, props()))
    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))
    if (change === 'unmount') view.unmount()
    else if (change === 'close') fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기 모달 닫기' }))
    else view.rerender(createElement(ReferenceActionSidebar, props(change === 'switch' ? { referenceAnalysisId: 'B' } : { promptAvailable: false })))
    await act(async () => pending.resolve({ version: 'reference-analysis-planning-guide.v1', instructions: '오래된 지침' }))
    expect(screen.queryByText(/오래된 지침/)).toBeNull()
    expect(mocks.copy).not.toHaveBeenCalled()
  })

  it('does not revive an opened prompt when access is removed and restored', async () => {
    const view = render(createElement(ReferenceActionSidebar, props()))
    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))
    await screen.findByText(/서버 공통 지침/)
    view.rerender(createElement(ReferenceActionSidebar, props({ promptAvailable: false })))
    view.rerender(createElement(ReferenceActionSidebar, props()))
    expect(screen.queryByRole('button', { name: '복사하기' })).toBeNull()
  })

  it('does not request guide when the plan disallows prompts', () => {
    render(createElement(ReferenceActionSidebar, props({ promptAvailable: false })))
    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))
    expect(mocks.guide).not.toHaveBeenCalled()
  })
})
