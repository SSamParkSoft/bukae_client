import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ReferenceActionSidebar } from './ReferenceActionSidebar'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  openSubmissionModal: vi.fn(),
  start: vi.fn(),
  requestPrompt: vi.fn(),
  buildPrompt: vi.fn(() => '준비 체크리스트\n[ ] 영상 주제'),
  copyPrompt: vi.fn(async () => true),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
}))

vi.mock('@/lib/services/referenceGuideGenerations', () => ({
  startReferenceGuideGeneration: mocks.start,
}))

vi.mock('../hooks/useReferenceIntelligence', () => ({
  requestReferencePrompt: mocks.requestPrompt,
}))

vi.mock('../lib/prompt', () => ({
  buildInteractiveReferencePrompt: mocks.buildPrompt,
  copyPromptText: mocks.copyPrompt,
}))

const projection = {
  videoSummary: { content: '요약', flow: '흐름', threeLineSummary: ['하나', '둘', '셋'] as [string, string, string] },
  frameworkStages: [{ name: '도입', contentSummary: '관심을 여는 단계' }],
  overallStyle: {
    summary: '요약',
    visualTone: '톤',
    editingRhythm: '리듬',
    captionStrategy: '자막',
    soundStrategy: '사운드',
    emotionalArc: '감정',
  },
}

function renderSidebar() {
  render(<ReferenceActionSidebar referenceAnalysisId="00000000-0000-4000-8000-000000000001" projection={projection} onOpenSubmissionModal={mocks.openSubmissionModal} submissionTriggerRef={{ current: null }} />)
}

describe('ReferenceActionSidebar direct guide action', () => {
  it('starts one direct generation and navigates with the durable identities', async () => {
    mocks.start.mockResolvedValue({
      projectId: '00000000-0000-4000-8000-000000000002',
      generationRequestId: '00000000-0000-4000-8000-000000000003',
    })

    renderSidebar()
    fireEvent.click(screen.getByRole('button', { name: '촬영가이드 생성하기' }))

    await waitFor(() => expect(mocks.start).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000001'))
    expect(mocks.push).toHaveBeenCalledWith(
      '/shooting-guide?mode=reference&directGeneration=1&referenceAnalysisId=00000000-0000-4000-8000-000000000001&projectId=00000000-0000-4000-8000-000000000002&generationRequestId=00000000-0000-4000-8000-000000000003',
    )
  })

  it('keeps the completed result action in an advanced feature group', () => {
    renderSidebar()

    expect(screen.getByText('고급 기능')).toBeTruthy()
    expect(screen.getByRole('button', { name: '촬영가이드 생성하기' })).toBeTruthy()
  })

  it('builds and copies the local prompt without calling the prompt API', async () => {
    renderSidebar()

    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))

    expect(mocks.buildPrompt).toHaveBeenCalledWith(projection)
    expect(mocks.requestPrompt).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByText('준비 체크리스트')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '복사하기' }))
    await waitFor(() => expect(mocks.copyPrompt).toHaveBeenCalledWith('준비 체크리스트\n[ ] 영상 주제'))
    expect(screen.getByRole('status').textContent).toContain('프롬프트를 복사했어요.')
  })

  it('opens another reference submission instead of comparing the current result', () => {
    renderSidebar()

    fireEvent.click(screen.getByRole('button', { name: '추가 레퍼런스 분석하기' }))

    expect(mocks.openSubmissionModal).toHaveBeenCalledOnce()
    expect(mocks.push).not.toHaveBeenCalledWith('/reference?compare=00000000-0000-4000-8000-000000000001')
  })

  it('opens and closes an action drawer from its icon', () => {
    render(<ReferenceActionSidebar referenceAnalysisId="00000000-0000-4000-8000-000000000001" projection={projection} onOpenSubmissionModal={mocks.openSubmissionModal} submissionTriggerRef={{ current: null }} />)

    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))
    expect(screen.getByRole('dialog', { name: '프롬프트 만들기' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '닫기' }))
    expect(screen.queryByRole('dialog', { name: '프롬프트 만들기' })).toBeNull()
  })

  it('shows the guide credit table in its modal', () => {
    renderSidebar()

    fireEvent.click(screen.getByRole('button', { name: '촬영가이드 생성하기' }))

    expect(screen.getByText('영상 길이별 크레딧')).toBeTruthy()
    expect(screen.getByText('1분 이하')).toBeTruthy()
    expect(screen.getByText('2분 이하')).toBeTruthy()
    expect(screen.getByText('3분 이하')).toBeTruthy()
    expect(screen.getByText('400 크레딧')).toBeTruthy()
    expect(screen.getByText('500 크레딧')).toBeTruthy()
    expect(screen.getByText('600 크레딧')).toBeTruthy()
  })
})
