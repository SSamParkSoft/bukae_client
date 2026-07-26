// @vitest-environment jsdom

import { createElement, type ReactNode } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const authState = { user: { id: '99999999-9999-4999-8999-999999999992', email: 'first@example.com' } as { id: string; email: string } | null }
const queryKeys: unknown[][] = []
const router = { push: vi.fn(), replace: vi.fn() }
let currentSearchParams = new URLSearchParams()
let historyData = {
  items: [] as Array<Record<string, unknown>>,
  page: 0,
  size: 5,
  totalElements: 0,
  totalPages: 0,
  hasPrevious: false,
  hasNext: false,
}

vi.mock('next/link', () => ({
  default: ({ children }: { children: ReactNode }) => createElement('a', null, children),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () => currentSearchParams,
}))
vi.mock('@tanstack/react-query', () => ({
  useQuery: (options: { queryKey: unknown[] }) => {
    queryKeys.push(options.queryKey)
    return {
      data: historyData,
      isPending: false,
      isError: false,
    }
  },
  useQueryClient: () => ({ prefetchQuery: vi.fn() }),
}))
vi.mock('@/store/useAuthStore', () => ({
  useAuthStore: (selector: (state: typeof authState) => unknown) => selector(authState),
}))
vi.mock('@/lib/services/projectHistory', () => ({
  getProjectHistory: vi.fn(),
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
        projectId: 'project-1',
        title: '완료 프로젝트',
        benchmarkUrl: 'https://youtube.com/shorts/project-1',
        thumbnailUrl: null,
        mainText: '완료 프로젝트 본문',
        durationSeconds: 67,
        generationRequestId: 'generation-1',
        generationStatus: 'COMPLETED',
        platformType: 'YOUTUBE',
        platformLabel: 'YouTube Shorts',
        generationCompletedAt: '2026-07-26T12:00:00.000Z',
        retentionPlan: 'PRO',
        expiresAt: '2026-08-02T12:00:00.000Z',
        remainingDays: 7,
        retentionStatus: 'ACTIVE',
        href: '/shooting-guide?projectId=project-1&generationRequestId=generation-1',
        readOnly: true,
        updatedAt: '2026-07-26T12:00:00.000Z',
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
    expect((screen.getByRole('combobox', { name: '프로젝트 정렬' }) as HTMLSelectElement).value).toBe('OLDEST')
    const expiration = screen.getByText('2026.08.02 만료 · D-7')
    expect(expiration.className).toContain('text-red-300')
    expect(expiration.className).toContain('justify-self-end')
    const platformBadge = screen.getAllByText('YouTube Shorts')[1]
    const url = screen.getByText('https://youtube.com/shorts/project-1')
    expect(platformBadge.compareDocumentPosition(url) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Instagram' }))
    expect(router.push).toHaveBeenLastCalledWith('/projects?platform=INSTAGRAM&sort=OLDEST&page=1')

    fireEvent.change(screen.getByRole('combobox', { name: '프로젝트 정렬' }), { target: { value: 'NEWEST' } })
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
        projectId: 'legacy-project',
        title: '기존 프로젝트',
        benchmarkUrl: null,
        thumbnailUrl: null,
        mainText: null,
        durationSeconds: null,
        generationRequestId: 'legacy-generation',
        generationStatus: 'COMPLETED',
        platformType: null,
        platformLabel: null,
        generationCompletedAt: '2026-06-01T12:00:00.000Z',
        retentionPlan: null,
        expiresAt: null,
        remainingDays: null,
        retentionStatus: 'LEGACY_EXEMPT',
        href: '/shooting-guide?projectId=legacy-project&generationRequestId=legacy-generation',
        readOnly: true,
        updatedAt: '2026-06-01T12:00:00.000Z',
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
})
