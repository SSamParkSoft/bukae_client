// @vitest-environment jsdom

import { createElement, type ComponentProps } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/store/useAuthStore'

const mocks = vi.hoisted(() => ({ acquire: vi.fn(), pathname: '/', push: vi.fn() }))

vi.mock('next/navigation', () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => ({ push: mocks.push }),
}))
vi.mock('./AuthSessionBootstrap', () => ({ acquireAuthSessionBootstrap: mocks.acquire }))

import { HomeAudience, useLandingEntry } from './HomeAudience'

const user = { id: 'landing-test-user', email: null, name: 'Creator', profileImageUrl: null }

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((promiseResolve) => { resolve = promiseResolve })
  return { promise, resolve }
}

function LandingFixture() {
  const { enter, isPending } = useLandingEntry()
  return createElement('button', {
    type: 'button',
    onClick: () => void enter(),
    'aria-busy': isPending,
  }, '방문자 랜딩')
}

function view(overrides: Partial<ComponentProps<typeof HomeAudience>> = {}) {
  const props: ComponentProps<typeof HomeAudience> = {
    initialUser: null,
    landing: createElement(LandingFixture),
    children: createElement('div', null, '기존 기능 홈'),
    ...overrides,
  }
  return createElement(HomeAudience, props, props.children)
}

beforeEach(() => {
  mocks.pathname = '/'
  mocks.push.mockReset()
  mocks.acquire.mockReset()
  useAuthStore.setState({ user: null, sessionInvalidated: false, sessionGeneration: 0 })
})
afterEach(cleanup)

describe('HomeAudience', () => {
  it('renders the landing immediately without a validated server session', () => {
    render(view())
    expect(screen.getByText('방문자 랜딩')).toBeTruthy()
    expect(screen.queryByText('기존 기능 홈')).toBeNull()
    expect(screen.queryByText('세션을 확인하고 있어요.')).toBeNull()
  })

  it('renders the existing home immediately from a validated server session', () => {
    render(view({ initialUser: user }))
    expect(screen.getByText('기존 기능 홈')).toBeTruthy()
    expect(screen.queryByText('방문자 랜딩')).toBeNull()
  })

  it('keeps a background-recovered user on the landing until entry is clicked', () => {
    render(view())
    act(() => { useAuthStore.getState().syncUserIfCurrent(user, 0) })
    expect(screen.getByText('방문자 랜딩')).toBeTruthy()
    expect(screen.queryByText('기존 기능 홈')).toBeNull()
  })

  it('awaits a pending check and opens the existing home on success', async () => {
    const pending = deferred<typeof user | null>()
    const release = vi.fn()
    mocks.acquire.mockReturnValue({ promise: pending.promise, release })
    render(view())

    fireEvent.click(screen.getByRole('button', { name: '방문자 랜딩' }))
    expect(screen.getByRole('button').getAttribute('aria-busy')).toBe('true')
    act(() => {
      useAuthStore.getState().syncUserIfCurrent(user, 0)
      pending.resolve(user)
    })

    await waitFor(() => expect(screen.getByText('기존 기능 홈')).toBeTruthy())
    expect(mocks.acquire).toHaveBeenCalledOnce()
    expect(release).toHaveBeenCalledOnce()
    expect(mocks.push).not.toHaveBeenCalled()
  })

  it('routes to login when the entry check cannot recover a user', async () => {
    const release = vi.fn()
    mocks.acquire.mockReturnValue({ promise: Promise.resolve(null), release })
    render(view())

    fireEvent.click(screen.getByRole('button', { name: '방문자 랜딩' }))

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/login'))
    expect(release).toHaveBeenCalledOnce()
  })

  it('routes to login when its failed check invalidates the captured generation', async () => {
    const generation = useAuthStore.getState().sessionGeneration
    const release = vi.fn()
    mocks.acquire.mockReturnValue({
      promise: Promise.resolve().then(() => {
        useAuthStore.getState().clearUserIfCurrent(generation)
        return null
      }),
      release,
    })
    render(view())

    fireEvent.click(screen.getByRole('button', { name: '방문자 랜딩' }))

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/login'))
  })

  it('revalidates a background-recovered user when the CTA is clicked later', async () => {
    const release = vi.fn()
    mocks.acquire.mockReturnValue({ promise: Promise.resolve(user), release })
    render(view())
    act(() => { useAuthStore.getState().syncUserIfCurrent(user, 0) })

    expect(screen.getByText('방문자 랜딩')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '방문자 랜딩' }))

    await waitFor(() => expect(screen.getByText('기존 기능 홈')).toBeTruthy())
    expect(mocks.acquire).toHaveBeenCalledOnce()
  })

  it('ignores a late failed check after leaving the landing route', async () => {
    const pending = deferred<typeof user | null>()
    const releaseCall = vi.fn()
    let released = false
    const release = () => {
      if (released) return
      released = true
      releaseCall()
    }
    mocks.acquire.mockReturnValue({ promise: pending.promise, release })
    const rendered = render(view())

    fireEvent.click(screen.getByRole('button', { name: '방문자 랜딩' }))
    mocks.pathname = '/reference'
    rendered.rerender(view())
    act(() => { pending.resolve(null) })

    await waitFor(() => expect(releaseCall).toHaveBeenCalledOnce())
    expect(mocks.push).not.toHaveBeenCalled()
    expect(screen.getByText('기존 기능 홈')).toBeTruthy()
  })

  it('reenables entry after leaving and returning while the old check is hung', () => {
    const pending = deferred<typeof user | null>()
    const release = vi.fn()
    mocks.acquire.mockReturnValue({ promise: pending.promise, release })
    const rendered = render(view())

    fireEvent.click(screen.getByRole('button', { name: '방문자 랜딩' }))
    expect(screen.getByRole('button').getAttribute('aria-busy')).toBe('true')

    mocks.pathname = '/reference'
    rendered.rerender(view())
    mocks.pathname = '/'
    rendered.rerender(view())

    expect(screen.getByRole('button').getAttribute('aria-busy')).toBe('false')
    expect(release).toHaveBeenCalledOnce()
  })

  it('keeps CTA-approved entry across non-root navigation', async () => {
    const release = vi.fn()
    mocks.acquire.mockReturnValue({ promise: Promise.resolve(user), release })
    const rendered = render(view())
    act(() => { useAuthStore.getState().syncUserIfCurrent(user, 0) })

    fireEvent.click(screen.getByRole('button', { name: '방문자 랜딩' }))
    await waitFor(() => expect(screen.getByText('기존 기능 홈')).toBeTruthy())

    mocks.pathname = '/reference'
    rendered.rerender(view())
    mocks.pathname = '/'
    rendered.rerender(view())

    expect(screen.getByText('기존 기능 홈')).toBeTruthy()
    expect(screen.queryByText('방문자 랜딩')).toBeNull()
  })

  it('keeps a newer login when an older entry check settles after logout', async () => {
    const pending = deferred<typeof user | null>()
    const release = vi.fn()
    mocks.acquire.mockReturnValue({ promise: pending.promise, release })
    render(view())

    fireEvent.click(screen.getByRole('button', { name: '방문자 랜딩' }))
    act(() => {
      useAuthStore.getState().clearUser()
      useAuthStore.getState().setUser(user)
      pending.resolve(null)
    })

    await waitFor(() => expect(screen.getByText('기존 기능 홈')).toBeTruthy())
    expect(mocks.push).not.toHaveBeenCalled()
  })

  it('does not restore server home after logout, and follows a later login', () => {
    render(view({ initialUser: user }))
    act(() => { useAuthStore.getState().clearUser() })
    expect(screen.getByText('방문자 랜딩')).toBeTruthy()
    act(() => { useAuthStore.getState().setUser(user) })
    expect(screen.getByText('기존 기능 홈')).toBeTruthy()
  })

  it('leaves every non-root route to its existing page and access checks', () => {
    mocks.pathname = '/reference'
    render(view())
    expect(screen.getByText('기존 기능 홈')).toBeTruthy()
    expect(screen.queryByText('방문자 랜딩')).toBeNull()
  })
})
