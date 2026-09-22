// @vitest-environment jsdom

import { createElement, Fragment, type ReactNode } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ServiceResponseError } from '@/lib/services/apiError'

const mocks = vi.hoisted(() => ({
  createReferenceIdeation: vi.fn(),
  invalidateUserPlan: vi.fn(),
  refreshProjectHistoryAfterCreate: vi.fn(),
  galleryMode: 'ready' as 'ready' | 'loading' | 'error',
}))
const queryClient = {}
const userId = '99999999-9999-4999-8999-999999999992'
const firstId = '33333333-3333-4333-8333-000000000001'
const secondId = '33333333-3333-4333-8333-000000000002'

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children: ReactNode }) => createElement(Fragment, null, children),
  motion: { div: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => createElement('div', props, children), section: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => createElement('section', props, children) },
  useReducedMotion: () => false,
}))
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => queryClient }))
vi.mock('@/store/useAuthStore', () => ({ useAuthStore: (selector: (state: { user: { id: string } }) => unknown) => selector({ user: { id: userId } }) }))
vi.mock('@/lib/services/planQuery', () => ({ invalidateUserPlan: mocks.invalidateUserPlan }))
vi.mock('@/lib/services/historyQuery', () => ({ refreshProjectHistoryAfterCreate: mocks.refreshProjectHistoryAfterCreate }))
vi.mock('@/features/projectHistory/ui/CommonAnalysisHistoryGallery', () => ({
  CommonAnalysisHistoryGallery: ({ onSelectionChange }: { onSelectionChange: (ids: string[], eligible: boolean, sources: Array<{ sourceId: string; referenceAnalysisId: string }>) => void }) => {
    if (mocks.galleryMode === 'loading') return createElement('p', { role: 'status' }, '불러오는 중')
    if (mocks.galleryMode === 'error') return createElement('p', { role: 'alert' }, '기록을 불러오지 못했습니다')
    return createElement(Fragment, null,
      createElement('button', { type: 'button', onClick: () => onSelectionChange([firstId, secondId], true, [{ sourceId: '44444444-4444-4444-8444-000000000001', referenceAnalysisId: firstId }, { sourceId: '44444444-4444-4444-8444-000000000002', referenceAnalysisId: secondId }]) }, 'gallery select two'),
    )
  },
}))
vi.mock('@/lib/services/referenceIdeation', () => ({ createReferenceIdeation: mocks.createReferenceIdeation }))

import { AnalyzeHomeCommonAnalysisModal } from './AnalyzeHomeCommonAnalysisModal'

afterEach(() => { cleanup(); mocks.createReferenceIdeation.mockReset(); mocks.invalidateUserPlan.mockReset(); mocks.refreshProjectHistoryAfterCreate.mockReset(); mocks.galleryMode = 'ready' })

function renderModal(onSubmitted = vi.fn()) {
  return { onSubmitted, ...render(createElement(AnalyzeHomeCommonAnalysisModal, { open: true, returnFocusRef: { current: null }, onClose: vi.fn(), onSubmitted })) }
}

describe('AnalyzeHomeCommonAnalysisModal', () => {
  it('shows one Pro dialog and returns to the selected form without another create request', async () => {
    mocks.createReferenceIdeation.mockRejectedValue(new ServiceResponseError('create', 403, JSON.stringify({ code: 'PLAN002' })))
    const { onSubmitted } = renderModal()
    fireEvent.click(screen.getByRole('button', { name: 'gallery select two' }))
    fireEvent.click(screen.getByRole('button', { name: '기획 인사이트' }))

    expect(await screen.findByRole('dialog', { name: '기획 인사이트' })).toBeTruthy()
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(screen.getByText('PRO')).toBeTruthy()
    expect(screen.getByText('Pro 구독이 필요한 기능이에요')).toBeTruthy()
    expect(screen.getByRole('link', { name: '요금제 확인' }).getAttribute('href')).toBe('/pricing')
    expect(screen.getByText('2개 선택됨')).toBeTruthy()
    expect(onSubmitted).not.toHaveBeenCalled()
    expect(screen.queryByText('기획 인사이트 요청에 실패했습니다.')).toBeNull()

    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: '요금제 안내 닫기' })))
    fireEvent.keyDown(document, { key: 'Escape' })

    await waitFor(() => expect(screen.queryByText('PRO')).toBeNull())
    expect(screen.getByRole('dialog', { name: '기획 인사이트' })).toBeTruthy()
    expect(screen.getByText('2개 선택됨')).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '기획 인사이트' }))
    expect(mocks.createReferenceIdeation).toHaveBeenCalledTimes(1)
  })

  it('keeps one dialog selection instruction with a valid accessible description', () => {
    renderModal()
    const dialog = screen.getByRole('dialog', { name: '기획 인사이트' })

    expect(screen.getAllByText('완료된 레퍼런스 2개를 선택해 주세요.')).toHaveLength(1)
    expect(dialog.getAttribute('aria-labelledby')).toBe('home-common-analysis-dialog-title')
    expect(dialog.getAttribute('aria-describedby')).toBe('home-common-analysis-dialog-description')
    expect(document.getElementById('home-common-analysis-dialog-description')?.textContent).toBe('완료된 레퍼런스 2개를 선택해 주세요.')
  })

  it('keeps the header and CTA fixed around a shrinkable gallery host with a non-interactive fade', () => {
    renderModal()
    const dialog = screen.getByRole('dialog', { name: '기획 인사이트' })
    const galleryHost = screen.getByRole('button', { name: 'gallery select two' }).parentElement
    const submit = screen.getByRole('button', { name: '기획 인사이트' })
    const footer = submit.closest('div.mt-2')
    const fadeLayer = footer?.querySelector('[aria-hidden="true"]')
    const ctaContent = submit.parentElement

    expect(dialog.className).toContain('flex')
    expect(dialog.className).toContain('flex-col')
    expect(dialog.className).toContain('max-h-[calc(100dvh-3rem)]')
    expect(dialog.className).toContain('overflow-hidden')
    expect(dialog.className).not.toContain('overflow-y-auto')
    expect(screen.getByRole('heading', { name: '기획 인사이트' }).compareDocumentPosition(galleryHost as Node)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(galleryHost?.className).toContain('min-h-0')
    expect(galleryHost?.className).toContain('flex-1')
    expect(footer?.className).toContain('shrink-0')
    expect(footer?.className).toContain('relative')
    expect(footer?.className).not.toContain('bg-black/20')
    expect(footer?.className).not.toContain('border')
    expect(fadeLayer?.className).toContain('pointer-events-none')
    expect(fadeLayer?.className).toContain('absolute')
    expect(fadeLayer?.className).toContain('-top-16')
    expect(fadeLayer?.className).toContain('bg-gradient-to-b')
    expect(fadeLayer?.className).toContain('from-transparent')
    expect(fadeLayer?.className).toContain('via-brand/55')
    expect(fadeLayer?.className).toContain('to-brand/95')
    expect(fadeLayer?.className).toContain('backdrop-blur-[2px]')
    expect(fadeLayer?.className).toContain('[mask-image:linear-gradient(to_bottom,transparent_0%,black_50%,black_100%)]')
    expect(fadeLayer?.className).toContain('[-webkit-mask-image:linear-gradient(to_bottom,transparent_0%,black_50%,black_100%)]')
    expect(ctaContent?.className).toContain('relative')
    expect(ctaContent?.className).toContain('z-10')
    expect(ctaContent?.className).toContain('pt-2')
    expect(ctaContent?.className).toContain('justify-between')
    expect(screen.getByText('0개 선택됨').className).toContain('font-14-md')
    expect(screen.getByText('0개 선택됨').className).toContain('text-white/60')
    fireEvent.click(screen.getByRole('button', { name: 'gallery select two' }))
    expect(screen.getByText('2개 선택됨')).toBeTruthy()
  })

  it('sends ordered nested source identities only after eligible selection', async () => {
    mocks.createReferenceIdeation.mockResolvedValue({ referenceIdeationId: '00000000-0000-4000-8000-000000000099' })
    const { onSubmitted } = renderModal()
    const submit = screen.getByRole('button', { name: '기획 인사이트' }) as HTMLButtonElement
    expect(submit.disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'gallery select two' }))
    expect(submit.disabled).toBe(false)
    fireEvent.click(submit)
    await waitFor(() => expect(mocks.createReferenceIdeation).toHaveBeenCalledWith({ sources: [{ sourceId: '44444444-4444-4444-8444-000000000001', referenceAnalysisId: firstId }, { sourceId: '44444444-4444-4444-8444-000000000002', referenceAnalysisId: secondId }] }, expect.any(String)))
    expect(mocks.invalidateUserPlan).toHaveBeenCalledTimes(1)
    expect(mocks.refreshProjectHistoryAfterCreate).toHaveBeenCalledWith(queryClient, userId)
    expect(onSubmitted).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000099')
  })

  it('keeps the dialog open and selections after a create failure, with the alert below the submit row', async () => {
    mocks.createReferenceIdeation.mockRejectedValue(new Error('unavailable'))
    const { onSubmitted } = renderModal()
    fireEvent.click(screen.getByRole('button', { name: 'gallery select two' }))
    fireEvent.click(screen.getByRole('button', { name: '기획 인사이트' }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('기획 인사이트 요청에 실패했습니다.'))
    const submit = screen.getByRole('button', { name: '기획 인사이트' })
    const count = screen.getByText('2개 선택됨')
    const error = screen.getByRole('alert')
    const footer = submit.closest('div.mt-2')
    expect(onSubmitted).not.toHaveBeenCalled()
    expect(count).toBeTruthy()
    expect(submit.compareDocumentPosition(error) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(error.parentElement).toBe(footer)
    expect(error.className).toContain('w-full')
    expect(screen.queryByText('다시 시도해주세요')).toBeNull()
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('guards duplicate clicks and retries with same idempotency key', async () => {
    let rejectRequest: ((reason?: unknown) => void) | undefined
    mocks.createReferenceIdeation.mockImplementation(() => new Promise((_, reject) => { rejectRequest = reject }))
    renderModal()
    fireEvent.click(screen.getByRole('button', { name: 'gallery select two' }))
    const submit = screen.getByRole('button', { name: '기획 인사이트' })
    fireEvent.click(submit)
    fireEvent.click(submit)
    await waitFor(() => expect(mocks.createReferenceIdeation).toHaveBeenCalledTimes(1))
    const firstKey = mocks.createReferenceIdeation.mock.calls[0]?.[1]
    rejectRequest?.(new Error('unavailable'))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('기획 인사이트 요청에 실패했습니다.'))
    mocks.createReferenceIdeation.mockResolvedValue({ referenceIdeationId: '00000000-0000-4000-8000-000000000099' })
    fireEvent.click(screen.getByRole('button', { name: '기획 인사이트' }))
    await waitFor(() => expect(mocks.createReferenceIdeation).toHaveBeenCalledTimes(2))
    expect(mocks.createReferenceIdeation.mock.calls[1]?.[1]).toBe(firstKey)
  })

  it('keeps the creation control disabled while gallery loading or error is visible', () => {
    mocks.galleryMode = 'loading'
    const { rerender } = renderModal()
    expect(screen.getByRole('status')).toBeTruthy()
    expect((screen.getByRole('button', { name: '기획 인사이트' }) as HTMLButtonElement).disabled).toBe(true)
    mocks.galleryMode = 'error'
    rerender(createElement(AnalyzeHomeCommonAnalysisModal, { open: true, returnFocusRef: { current: null }, onClose: vi.fn(), onSubmitted: vi.fn() }))
    expect(screen.getByRole('alert').textContent).toContain('기록을 불러오지 못했습니다')
  })
})
