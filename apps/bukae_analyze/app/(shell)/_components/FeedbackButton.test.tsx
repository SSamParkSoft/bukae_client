// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'
import { useFeedbackOutbox } from '@/features/feedback/state/FeedbackOutboxProvider'
import { FeedbackButton } from './FeedbackButton'

vi.mock('next/navigation', () => ({ usePathname: () => '/projects' }))
vi.mock('@/lib/config/feedback', () => ({ NATIVE_FEEDBACK_ENABLED: true }))
vi.mock('@/features/feedback/state/FeedbackOutboxProvider', () => ({ useFeedbackOutbox: vi.fn() }))

const user = { id: 'user-a', name: 'A', email: null, profileImageUrl: null }
const outbox = {
  userId: null, generation: 0, items: [], sending: null, delayed: false, accepted: false,
  showReceipt: false, now: 0, save: vi.fn(), retry: vi.fn(), remove: vi.fn(),
}
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('renders the launcher before hydration and updates an open dialog from automatic session state', () => {
  vi.stubGlobal('fetch', vi.fn())
  vi.mocked(useFeedbackOutbox).mockReturnValue({ ...outbox, access: 'checking' })
  expect(renderToString(<FeedbackButton user={null} />)).toContain('피드백 남기기')
  const view = render(<FeedbackButton user={null} />)
  fireEvent.click(screen.getByRole('button', { name: '피드백 남기기' }))
  expect(screen.getByText('로그인 상태를 확인하고 있어요.')).toBeTruthy()

  vi.mocked(useFeedbackOutbox).mockReturnValue({ ...outbox, userId: user.id, access: 'authenticated' })
  view.rerender(<FeedbackButton user={user} />)
  expect(screen.getByRole('textbox')).toBeTruthy()

  vi.mocked(useFeedbackOutbox).mockReturnValue({ ...outbox, generation: 1, access: 'guest' })
  view.rerender(<FeedbackButton user={null} />)
  expect(screen.queryByRole('textbox')).toBeNull()
  expect(screen.getByRole('link', { name: '로그인하기' }).getAttribute('href')).toBe('/login')
  expect(globalThis.fetch).not.toHaveBeenCalled()
})
