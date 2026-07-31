// @vitest-environment jsdom

import { createElement, type ReactNode } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { HistoryPageResponseDto } from '@/lib/types/api/history'

const authState = { user: { id: '99999999-9999-4999-8999-999999999992', email: 'first@example.com' } as { id: string; email: string } | null }
const queryKeys: unknown[][] = []
const router = { push: vi.fn(), replace: vi.fn() }
const prefetchQuery = vi.fn()
let currentSearchParams = new URLSearchParams()
let historyData: HistoryPageResponseDto = {
  items: [],
  page: 0,
  size: 5,
  totalElements: 0,
  totalPages: 0,
  hasPrevious: false,
  hasNext: false,
}

const projectId = '11111111-1111-4111-8111-111111111111'
const generationRequestId = '22222222-2222-4222-8222-222222222222'

function referenceId(index: number): string {
  return `33333333-3333-4333-8333-${String(index).padStart(12, '0')}`
}

const project = {
  projectId,
  title: '완료 프로젝트',
  benchmarkUrl: 'https://youtube.com/shorts/project-1',
  thumbnailUrl: null,
  mainText: '완료 프로젝트 본문',
  durationSeconds: 67,
  generationRequestId,
  generationStatus: 'COMPLETED',
  platformType: 'YOUTUBE' as const,
  generationCompletedAt: '2026-07-26T12:00:00.000Z',
  retentionPlan: 'PRO' as const,
  expiresAt: '2026-08-02T12:00:00.000Z',
  remainingDays: 7,
  retentionStatus: 'ACTIVE' as const,
  createdAt: '2026-07-26T11:00:00.000Z',
  updatedAt: '2026-07-26T12:00:00.000Z',
}

const referenceStatuses = ['QUEUED', 'METADATA_PENDING', 'ANALYZING', 'PERSISTING', 'COMPLETED', 'FAILED', 'EXPIRED'] as const

function createReferenceItem(status: typeof referenceStatuses[number], index: number) {
  const id = referenceId(index)
  return {
    itemType: 'REFERENCE' as const,
    itemId: id,
    status,
    occurredAt: `2026-08-01T01:0${index}:00.000Z`,
    project: null,
    reference: {
      referenceAnalysisId: id,
      sourceId: `44444444-4444-4444-8444-${String(index).padStart(12, '0')}`,
      title: `레퍼런스 ${index}`,
      platform: 'YOUTUBE' as const,
      platformVideoId: `video-${index}`,
      status,
      failure: status === 'FAILED' ? 'ANALYSIS_FAILED' as const : status === 'EXPIRED' ? 'EXPIRED' as const : null,
      createdAt: `2026-08-01T01:0${index}:00.000Z`,
      updatedAt: `2026-08-01T01:0${index}:30.000Z`,
      categoryIds: [],
    },
  }
}

vi.mock('next/link', () => ({
  default: ({ children, href }: { children: ReactNode; href: string }) => createElement('a', { href }, children),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () => currentSearchParams,
}))
vi.mock('@tanstack/react-query', () => ({
  useQuery: (options: { queryKey: unknown[]; select?: (data: HistoryPageResponseDto) => unknown }) => {
    queryKeys.push(options.queryKey)
    return {
      data: options.select ? options.select(historyData) : historyData,
      isPending: false,
      isError: false,
    }
  },
  useQueryClient: () => ({ prefetchQuery }),
}))
vi.mock('@/store/useAuthStore', () => ({
  useAuthStore: (selector: (state: typeof authState) => unknown) => selector(authState),
}))
vi.mock('@/lib/services/history', () => ({
  getHistory: vi.fn(),
}))

import { ProjectHistoryList } from './ProjectHistoryList'

afterEach(() => {
  cleanup()
  queryKeys.length = 0
  currentSearchParams = new URLSearchParams()
  historyData = {
    items: [],
    page: 0,
    size: 5,
    totalElements: 0,
    totalPages: 0,
    hasPrevious: false,
    hasNext: false,
  }
  router.push.mockReset()
  router.replace.mockReset()
  prefetchQuery.mockReset()
  authState.user = { id: '99999999-9999-4999-8999-999999999992', email: 'first@example.com' }
})

describe('ProjectHistoryList', () => {
  it('scopes history query keys to the authenticated user', () => {
    const view = render(createElement(ProjectHistoryList))

    authState.user = { id: '99999999-9999-4999-8999-999999999991', email: 'second@example.com' }
    view.rerender(createElement(ProjectHistoryList))

    expect(queryKeys[0]).toEqual(['project-history', '99999999-9999-4999-8999-999999999992', null, 'NEWEST', 0, 5])
    expect(queryKeys[1]).toEqual(['project-history', '99999999-9999-4999-8999-999999999991', null, 'NEWEST', 0, 5])
  })

  it('renders platform controls and resets the page when controls change', () => {
    currentSearchParams = new URLSearchParams('platform=YOUTUBE&sort=OLDEST&page=2')
    historyData = {
      items: [{
        itemType: 'PROJECT',
        itemId: projectId,
        status: 'COMPLETED',
        occurredAt: project.updatedAt,
        project,
        reference: null,
      }],
      page: 1,
      size: 5,
      totalElements: 6,
      totalPages: 2,
      hasPrevious: true,
      hasNext: false,
    }

    render(createElement(ProjectHistoryList))

    expect(screen.getByRole('button', { name: 'YouTube Shorts' }).getAttribute('aria-pressed')).toBe('true')
    expect((screen.getByRole('combobox', { name: '분석 기록 정렬' }) as HTMLSelectElement).value).toBe('OLDEST')
    const expiration = screen.getByText('2026.08.02 만료 · D-7')
    expect(expiration.className).toContain('text-red-300')
    expect(expiration.className).toContain('justify-self-end')
    const platformBadge = screen.getAllByText('YouTube Shorts')[1]
    const url = screen.getByText('https://youtube.com/shorts/project-1')
    expect(platformBadge.compareDocumentPosition(url) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Instagram' }))
    expect(router.push).toHaveBeenLastCalledWith('/projects?platform=INSTAGRAM&sort=OLDEST&page=1')

    fireEvent.change(screen.getByRole('combobox', { name: '분석 기록 정렬' }), { target: { value: 'NEWEST' } })
    expect(router.push).toHaveBeenLastCalledWith('/projects?platform=YOUTUBE&sort=NEWEST&page=1')

    fireEvent.click(screen.getByRole('button', { name: '전체' }))
    expect(router.push).toHaveBeenLastCalledWith('/projects?sort=OLDEST&page=1')
  })

  it('shows and then removes only the expired notice query parameter', () => {
    currentSearchParams = new URLSearchParams('platform=TIKTOK&sort=OLDEST&page=3&notice=project-expired')

    render(createElement(ProjectHistoryList))

    expect(screen.getByRole('alert').textContent).toContain('보관기간이 만료되어 삭제된 프로젝트입니다')
    expect(router.replace).toHaveBeenCalledWith('/projects?platform=TIKTOK&sort=OLDEST&page=3')
  })

  it('renders legacy projects without platform filters or retention countdowns', () => {
    historyData = {
      items: [{
        itemType: 'PROJECT',
        itemId: '55555555-5555-4555-8555-555555555555',
        status: 'COMPLETED',
        occurredAt: project.updatedAt,
        project: {
          ...project,
          projectId: '55555555-5555-4555-8555-555555555555',
          title: '기존 프로젝트',
          benchmarkUrl: null,
          mainText: null,
          durationSeconds: null,
          generationRequestId: '66666666-6666-4666-8666-666666666666',
          platformType: null,
          retentionPlan: null,
          expiresAt: null,
          remainingDays: null,
          retentionStatus: 'LEGACY_EXEMPT',
        },
        reference: null,
      }],
      page: 0,
      size: 5,
      totalElements: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    }

    render(createElement(ProjectHistoryList))

    expect(screen.getByText('플랫폼 정보 없음')).toBeTruthy()
    expect(screen.getByText('보관기간 적용 제외')).toBeTruthy()
    expect(screen.getByText('썸네일 없음')).toBeTruthy()
    expect(screen.getByText('메인 텍스트 없음')).toBeTruthy()
    expect(screen.getByRole('button', { name: '전체' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('renders every reference status in the server-provided order and links to its status route', () => {
    historyData = {
      items: referenceStatuses.map(createReferenceItem),
      page: 0,
      size: 5,
      totalElements: 7,
      totalPages: 2,
      hasPrevious: false,
      hasNext: true,
    }

    render(createElement(ProjectHistoryList))

    expect(screen.getAllByText('진행 중')).toHaveLength(4)
    expect(screen.getByText('접수 대기')).toBeTruthy()
    expect(screen.getByText('메타데이터 확인 중')).toBeTruthy()
    expect(screen.getByText('분석 중')).toBeTruthy()
    expect(screen.getByText('결과 저장 중')).toBeTruthy()
    expect(screen.getAllByText('완료')).toHaveLength(2)
    expect(screen.getAllByText('실패')).toHaveLength(2)
    expect(screen.getAllByText('만료')).toHaveLength(2)
    expect(screen.getByText('레퍼런스 1').closest('a')?.getAttribute('href')).toBe(`/reference?referenceAnalysisId=${referenceId(1)}`)
    expect(screen.getByText('레퍼런스 6').closest('a')?.getAttribute('href')).toBe(`/reference?referenceAnalysisId=${referenceId(6)}`)
    expect(screen.getByText('분석 보관 기간이 만료되었습니다.')).toBeTruthy()
    expect(screen.getByRole('button', { name: '다음' })).toBeTruthy()
  })

  it('uses neutral copy when the current filter has no history items', () => {
    render(createElement(ProjectHistoryList))

    expect(screen.getByText('현재 필터에 해당하는 분석 기록이 아직 없어요.')).toBeTruthy()
    expect(screen.queryByText('완료된 프로젝트가 아직 없어요.')).toBeNull()
  })
})
