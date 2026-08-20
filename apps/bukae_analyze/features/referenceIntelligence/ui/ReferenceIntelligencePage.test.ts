// @vitest-environment jsdom

import { createElement, type ReactNode } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReferenceAnalysisResult, ReferenceCategory, ReferenceHistoryItem } from '@/lib/types/domain/referenceIntelligence'
import type { ReferenceReportInput } from '../lib/referenceReport'

const mocks = vi.hoisted(() => ({
  submit: vi.fn(async () => null),
  push: vi.fn(),
  searchParams: new URLSearchParams(),
  referenceStatus: null as { status: 'QUEUED' | 'COMPLETED' | 'FAILED'; failure: { code: string; message: string; retryable: boolean } | null; result: ReferenceAnalysisResult | null; title?: string | null; sourceUrl?: string; memo?: string | null; platform?: 'YOUTUBE'; platformVideoId?: string; durationSec?: number | null } | null,
  sidebarReportInput: null as ReferenceReportInput | null,
  sidebarAnalysisId: null as string | null,
  historyItems: [] as ReferenceHistoryItem[],
  commonStatus: null as { status: 'QUEUED' | 'COMPLETED'; failure: null } | null,
  commonResult: null as {
    schemaVersion: 'reference-common.v1'
    commonAnalysisId: string
    sourceIds: string[]
    patterns: Array<{ patternId: string; semanticRole: string; sharedMeaning: string; techniqueCombinations: string[]; sourceIds: string[]; frequency: number; effect: string; contexts: string[] }>
    alternatives: Array<{ semanticRole: string; expression: string; difference: string; techniques: string[]; sourceIds: string[] }>
    sourceSummaries: Array<{ sourceId: string; summary3Lines: [string, string, string]; frameworkTree: Array<{ stepId: string; title: string; primaryRole: string; secondaryRoles: string[]; importantMoments: [] }> }>
    generatedAt: string
  } | null,
  commonThumbnailMosaic: [] as Array<{ sourceId: string; platform: 'YOUTUBE'; thumbnailUrl: string | null }>,
  createCategory: vi.fn(async (name: string) => ({
    categoryId: '00000000-0000-4000-8000-000000000003',
    name,
    createdAt: '2026-08-01T00:00:00',
  })),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
  useSearchParams: () => mocks.searchParams,
}))
vi.mock('@/components/loading/AnalysisLoadingOverlay', () => ({
  AnalysisLoadingOverlay: ({ visible, label }: { visible: boolean; label: string }) => visible
    ? createElement('div', { 'data-testid': 'analysis-loading-overlay' }, label)
    : null,
}))
vi.mock('./ReferenceSubmissionModal', () => ({
  ReferenceSubmissionModal: ({
    open,
    onClose,
    onSubmitted,
  }: {
    open: boolean
    onClose: () => void
    onSubmitted: (referenceAnalysisId: string) => void
  }) => open
    ? createElement(
      'div',
      { role: 'dialog' },
      createElement('button', { type: 'button', onClick: onClose }, '모달 취소'),
      createElement('button', { type: 'button', onClick: () => onSubmitted('00000000-0000-4000-8000-000000000099') }, '새 분석 제출 성공'),
    )
    : null,
}))
vi.mock('./ReferenceActionSidebar', () => ({
  ReferenceActionSidebar: (props: { referenceAnalysisId: string; reportInput: ReferenceReportInput }) => {
    mocks.sidebarReportInput = props.reportInput
    mocks.sidebarAnalysisId = props.referenceAnalysisId
    return createElement('div', { 'data-testid': 'reference-action-sidebar' })
  },
}))
vi.mock('./ReferenceEmbed', () => ({
  ReferenceEmbed: () => createElement('div', { 'data-testid': 'reference-embed' }),
  ReferenceTimecode: ({ children }: { children?: ReactNode }) => createElement('span', null, children),
}))
vi.mock('../hooks/useReferenceIntelligence', () => ({
  useReferenceCategories: () => ({
    categories: [{ categoryId: '00000000-0000-4000-8000-000000000001', name: '제품 소개', createdAt: '2026-08-01T00:00:00' }] satisfies ReferenceCategory[],
    isLoading: false,
    error: null,
    createCategory: mocks.createCategory,
  }),
  useReferenceHistory: () => ({ history: { items: mocks.historyItems }, isLoading: false }),
  useReferenceIntelligence: () => ({ status: mocks.referenceStatus, result: mocks.referenceStatus?.result ?? null, error: null }),
  useCommonReferenceIntelligence: () => ({ status: mocks.commonStatus, result: mocks.commonResult, thumbnailMosaic: mocks.commonThumbnailMosaic, error: null }),
  useReferenceSubmission: () => ({ isSubmitting: false, submitted: null, error: null, submit: mocks.submit }),
}))

import { ReferenceIntelligencePage } from './ReferenceIntelligencePage'

afterEach(() => {
  cleanup()
  mocks.submit.mockClear()
  mocks.push.mockClear()
  mocks.createCategory.mockClear()
  mocks.sidebarReportInput = null
  mocks.sidebarAnalysisId = null
  mocks.searchParams = new URLSearchParams()
  mocks.referenceStatus = null
  mocks.historyItems = []
  mocks.commonStatus = null
  mocks.commonResult = null
  mocks.commonThumbnailMosaic = []
})

const completedResult: ReferenceAnalysisResult = {
  schemaVersion: 'reference_analysis.v2',
  videoSummary: {
    content: '분석 요약',
    flow: '도입과 전개',
    threeLineSummary: ['첫째', '둘째', '셋째'],
  },
  transcriptSegments: [{ id: 'segment-1', startSec: 0, endSec: 2, text: '한국어 대사' }],
  scenes: [],
  frameworkStages: [{
    id: 'stage-1',
    name: '도입',
    startSec: 0,
    endSec: 2,
    role: '관심 유도',
    contentSummary: '질문으로 시작',
    sceneIds: [],
    transcriptSegmentIds: ['segment-1'],
    style: {
      camera: [{ startSec: 0, endSec: 1, role: 'framing', intensity: 'medium', choice: '정면', effect: '안정감', pattern: '단일 피사체', sceneIds: ['scene-1'] }],
      composition: [],
      editing: [],
      caption: [],
      bgm: [],
      soundEffects: [],
      emotion: [],
    },
  }],
  overallStyle: {
    summary: '차분한 스타일',
    visualTone: '밝은 톤',
    editingRhythm: '빠른 리듬',
    captionStrategy: '짧은 자막',
    soundStrategy: '효과음',
    emotionalArc: '호기심에서 확신',
  },
  exportPrompt: '이 스타일로 촬영하세요.',
}

it('passes the loaded completed report envelope to the sidebar', () => {
  mocks.searchParams = new URLSearchParams('referenceAnalysisId=00000000-0000-4000-8000-000000000010')
  mocks.referenceStatus = {
    status: 'COMPLETED',
    failure: null,
    result: completedResult,
    title: '완료된 레퍼런스',
    sourceUrl: 'https://example.com/completed',
    memo: '검토 메모',
    platform: 'YOUTUBE',
    platformVideoId: 'video-id',
    durationSec: 2,
  }
  render(createElement(ReferenceIntelligencePage))

  expect(screen.getByTestId('reference-action-sidebar')).toBeTruthy()
  expect(mocks.sidebarAnalysisId).toBe('00000000-0000-4000-8000-000000000010')
  expect(mocks.sidebarReportInput).toEqual({
    title: '완료된 레퍼런스',
    sourceUrl: 'https://example.com/completed',
    memo: '검토 메모',
    durationSec: 2,
    result: completedResult,
  })
})

it('keeps a V1-incompatible V2 failure out of result, history selection, and PDF actions', () => {
  mocks.searchParams = new URLSearchParams('referenceAnalysisId=00000000-0000-4000-8000-000000000010')
  mocks.referenceStatus = {
    status: 'FAILED',
    failure: { code: 'REFERENCE_ANALYSIS_VERSION_UNSUPPORTED', message: 'V1 결과는 V2에서 제공되지 않습니다.', retryable: false },
    result: null,
    durationSec: 2,
  }

  render(createElement(ReferenceIntelligencePage))

  expect(screen.getByText(/V1 결과는 V2에서 제공되지 않습니다/)).toBeTruthy()
  expect(screen.queryByTestId('reference-action-sidebar')).toBeNull()
  expect(screen.queryByTestId('reference-analysis-results')).toBeNull()
})

describe('ReferenceIntelligencePage submission', () => {
  it('sends selected category UUIDs only and has no category ID text input', async () => {
    render(createElement(ReferenceIntelligencePage))
    fireEvent.change(screen.getByPlaceholderText('YouTube Shorts, Instagram Reels, TikTok URL'), { target: { value: 'https://example.com/video' } })
    fireEvent.click(screen.getByRole('button', { name: '추가 정보 - 제목, 카테고리, 메모' }))
    fireEvent.change(screen.getByPlaceholderText('레퍼런스 이름'), { target: { value: '제품 소개' } })
    fireEvent.click(screen.getByRole('button', { name: '카테고리' }))
    fireEvent.click(screen.getByRole('checkbox', { name: '제품 소개' }))
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 분석 시작' }))

    await waitFor(() => expect(mocks.submit).toHaveBeenCalledWith({
      sourceUrl: 'https://example.com/video',
      title: '제품 소개',
      categoryIds: ['00000000-0000-4000-8000-000000000001'],
      memo: null,
    }))
    expect(screen.queryByLabelText('카테고리 ID')).toBeNull()
    expect(screen.queryByPlaceholderText('여러 개는 쉼표로 구분')).toBeNull()
  })

  it('submits the analysis request when no category is selected', async () => {
    render(createElement(ReferenceIntelligencePage))
    fireEvent.change(screen.getByPlaceholderText('YouTube Shorts, Instagram Reels, TikTok URL'), { target: { value: 'https://example.com/video' } })
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 분석 시작' }))

    await waitFor(() => expect(mocks.submit).toHaveBeenCalledWith({
      sourceUrl: 'https://example.com/video',
      title: null,
      categoryIds: [],
      memo: null,
    }))
  })

  it('keeps click-based category creation outside the analysis form submit path', async () => {
    const { container } = render(createElement(ReferenceIntelligencePage))
    fireEvent.click(screen.getByRole('button', { name: '추가 정보 - 제목, 카테고리, 메모' }))
    fireEvent.click(screen.getByRole('button', { name: '카테고리' }))
    fireEvent.click(screen.getByRole('button', { name: '+ 카테고리 추가하기' }))
    expect(container.querySelector('form form')).toBeNull()

    const input = screen.getByRole('textbox', { name: '카테고리 이름' })
    fireEvent.change(input, { target: { value: '새 카테고리' } })
    fireEvent.click(screen.getByRole('button', { name: '생성' }))

    await waitFor(() => expect(mocks.createCategory).toHaveBeenCalledWith('새 카테고리'))
    expect(mocks.submit).not.toHaveBeenCalled()
  })

  it('keeps Enter-based category creation outside the analysis form submit path', async () => {
    render(createElement(ReferenceIntelligencePage))
    fireEvent.click(screen.getByRole('button', { name: '추가 정보 - 제목, 카테고리, 메모' }))
    fireEvent.click(screen.getByRole('button', { name: '카테고리' }))
    fireEvent.click(screen.getByRole('button', { name: '+ 카테고리 추가하기' }))

    const input = screen.getByRole('textbox', { name: '카테고리 이름' })
    fireEvent.change(input, { target: { value: '키보드 카테고리' } })
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', charCode: 13 })

    await waitFor(() => expect(mocks.createCategory).toHaveBeenCalledWith('키보드 카테고리'))
    expect(mocks.submit).not.toHaveBeenCalled()
  })

  it('renders the individual pending actions below loading in a responsive group', () => {
    mocks.searchParams = new URLSearchParams('referenceAnalysisId=00000000-0000-4000-8000-000000000010')
    mocks.referenceStatus = { status: 'QUEUED', failure: null, result: null, durationSec: null }
    render(createElement(ReferenceIntelligencePage))

    expect(screen.getByTestId('analysis-loading-overlay')).toBeTruthy()
    const otherReferenceAction = screen.getByRole('button', { name: '추가 레퍼런스 분석하기' })
    const projectsAction = screen.getByRole('link', { name: '내 프로젝트 보기' })
    expect(otherReferenceAction).toBeTruthy()
    expect(projectsAction.getAttribute('href')).toBe('/projects')
    expect(otherReferenceAction.className).toContain('w-[176px]')
    expect(projectsAction.className).toContain('w-[176px]')
    const actions = screen.getByTestId('reference-analysis-actions')
    expect(actions.className).toContain('flex-col')
    expect(actions.className).toContain('sm:flex-row')
  })

  it('hides only the pending overlay while the shared submission modal is open and restores it on cancel', () => {
    mocks.searchParams = new URLSearchParams('referenceAnalysisId=00000000-0000-4000-8000-000000000010')
    mocks.referenceStatus = { status: 'QUEUED', failure: null, result: null, durationSec: null }
    render(createElement(ReferenceIntelligencePage))

    fireEvent.click(screen.getByRole('button', { name: '추가 레퍼런스 분석하기' }))
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.queryByTestId('analysis-loading-overlay')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '모달 취소' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByTestId('analysis-loading-overlay')).toBeTruthy()
  })

  it('routes a modal submission to the new canonical analysis URL', () => {
    mocks.searchParams = new URLSearchParams('referenceAnalysisId=00000000-0000-4000-8000-000000000010')
    mocks.referenceStatus = { status: 'QUEUED', failure: null, result: null }
    render(createElement(ReferenceIntelligencePage))

    fireEvent.click(screen.getByRole('button', { name: '추가 레퍼런스 분석하기' }))
    fireEvent.click(screen.getByRole('button', { name: '새 분석 제출 성공' }))

    expect(mocks.push).toHaveBeenCalledWith('/reference?referenceAnalysisId=00000000-0000-4000-8000-000000000099')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('does not render individual pending actions for a common-analysis-only route', () => {
    mocks.searchParams = new URLSearchParams('commonAnalysisId=00000000-0000-4000-8000-000000000020')
    mocks.commonStatus = { status: 'QUEUED', failure: null }
    render(createElement(ReferenceIntelligencePage))

    expect(screen.getByTestId('analysis-loading-overlay')).toBeTruthy()
    expect(screen.queryByRole('button', { name: '추가 레퍼런스 분석하기' })).toBeNull()
    expect(screen.queryByRole('link', { name: '내 프로젝트 보기' })).toBeNull()
  })

  it('keeps direct query entry on the existing status route without rendering a new form', () => {
    mocks.searchParams = new URLSearchParams('referenceAnalysisId=00000000-0000-4000-8000-000000000010')
    render(createElement(ReferenceIntelligencePage))

    expect(screen.queryByRole('form')).toBeNull()
    expect(screen.queryByTestId('analysis-loading-overlay')).toBeNull()
  })

  it('renders a Common result from the canonical commonAnalysisId route without the submission form', () => {
    mocks.searchParams = new URLSearchParams('commonAnalysisId=00000000-0000-4000-8000-000000000020')
    mocks.commonStatus = { status: 'COMPLETED', failure: null }
    mocks.commonResult = {
      schemaVersion: 'reference-common.v1',
      commonAnalysisId: '00000000-0000-4000-8000-000000000020',
      sourceIds: ['00000000-0000-4000-8000-000000000021'],
      patterns: [{ patternId: 'pattern-1', semanticRole: 'HOOK', sharedMeaning: '공통 도입', techniqueCombinations: [], sourceIds: ['00000000-0000-4000-8000-000000000021'], frequency: 1, effect: '집중', contexts: [] }],
      alternatives: [],
      sourceSummaries: [],
      generatedAt: '2026-08-01T00:00:00Z',
    }
    render(createElement(ReferenceIntelligencePage))

    expect(screen.queryByRole('form')).toBeNull()
    expect(screen.getByText('같은 역할에서 발견한 패턴')).toBeTruthy()
  })

  it('does not offer a history retry action without detail-only fields', () => {
    mocks.historyItems = [{
      referenceAnalysisId: '00000000-0000-4000-8000-000000000011',
      sourceId: '00000000-0000-4000-8000-000000000012',
      title: '실패한 레퍼런스',
      platform: 'YOUTUBE',
      status: 'FAILED',
      platformVideoId: 'failed-video',
      createdAt: '2026-08-01T00:00:00',
      updatedAt: '2026-08-01T00:01:00',
      categoryIds: [],
    }]
    render(createElement(ReferenceIntelligencePage))

    expect(screen.queryByRole('button', { name: '다시 분석하기' })).toBeNull()
  })
})
