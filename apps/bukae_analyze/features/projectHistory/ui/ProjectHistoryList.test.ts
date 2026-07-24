// @vitest-environment jsdom

import { createElement, type ReactNode } from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const authState = { user: { id: '99999999-9999-4999-8999-999999999992', email: 'first@example.com' } as { id: string; email: string } | null }
const queryKeys: unknown[][] = []

vi.mock('next/link', () => ({
  default: ({ children }: { children: ReactNode }) => createElement('a', null, children),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@tanstack/react-query', () => ({
  useQuery: (options: { queryKey: unknown[] }) => {
    queryKeys.push(options.queryKey)
    return {
      data: {
        items: [],
        page: 0,
        size: 5,
        totalElements: 0,
        totalPages: 0,
        hasPrevious: false,
        hasNext: false,
      },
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
  authState.user = { id: '99999999-9999-4999-8999-999999999992', email: 'first@example.com' }
})

describe('ProjectHistoryList', () => {
  it('scopes history query keys to the authenticated user', () => {
    const view = render(createElement(ProjectHistoryList))

    authState.user = { id: '99999999-9999-4999-8999-999999999991', email: 'second@example.com' }
    view.rerender(createElement(ProjectHistoryList))

    expect(queryKeys[0]).toEqual(['project-history', '99999999-9999-4999-8999-999999999992', 0, 5])
    expect(queryKeys[1]).toEqual(['project-history', '99999999-9999-4999-8999-999999999991', 0, 5])
  })
})
