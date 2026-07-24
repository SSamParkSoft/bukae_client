import { describe, expect, it, vi } from 'vitest'

const { getServerCurrentUser, redirect } = vi.hoisted(() => ({
  getServerCurrentUser: vi.fn(),
  redirect: vi.fn(),
}))

vi.mock('@/lib/server/authSession', () => ({ getServerCurrentUser }))
vi.mock('next/navigation', () => ({ redirect }))
vi.mock('@/features/pricing/ui/PricingPage', () => ({
  PricingPage: () => null,
}))

import PricingRoutePage, { metadata } from './page'

describe('pricing route', () => {
  it('pricing route metadata title is 요금제', () => {
    expect(metadata?.title).toBe('요금제')
  })

  it('redirects unauthenticated visitors to login', async () => {
    getServerCurrentUser.mockResolvedValue(null)

    await PricingRoutePage()

    expect(redirect).toHaveBeenCalledWith('/login')
  })

  it('renders the client pricing page directly', async () => {
    getServerCurrentUser.mockResolvedValue({ id: '99999999-9999-4999-8999-999999999988' })

    const page = await PricingRoutePage()

    expect(page.type.name).toBe('PricingPage')
  })
})
