import { beforeEach, describe, expect, it, vi } from 'vitest'

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect }))

import MyPage from './page'

describe('MyPage', () => {
  beforeEach(() => redirect.mockReset())

  it('redirects the legacy route to the canonical projects route', async () => {
    await MyPage({ searchParams: Promise.resolve({ page: '3' }) })

    expect(redirect).toHaveBeenCalledWith('/projects?page=3')
  })

  it('normalizes invalid or first-page pagination to the canonical route', async () => {
    await MyPage({ searchParams: Promise.resolve({ page: '1' }) })
    await MyPage({ searchParams: Promise.resolve({ page: 'oops' }) })

    expect(redirect).toHaveBeenNthCalledWith(1, '/projects')
    expect(redirect).toHaveBeenNthCalledWith(2, '/projects')
  })
})
