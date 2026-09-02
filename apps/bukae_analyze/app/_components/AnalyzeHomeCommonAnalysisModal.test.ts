// @vitest-environment jsdom

import { createElement, Fragment, type ReactNode } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ createCommonHistory: vi.fn(), galleryMode: 'ready' as 'ready' | 'loading' | 'error' }))
const firstId = '33333333-3333-4333-8333-000000000001'
const secondId = '33333333-3333-4333-8333-000000000002'

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children: ReactNode }) => createElement(Fragment, null, children),
  motion: { div: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => createElement('div', props, children), section: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => createElement('section', props, children) },
  useReducedMotion: () => false,
}))
vi.mock('@/features/projectHistory/ui/CommonAnalysisHistoryGallery', () => ({
  CommonAnalysisHistoryGallery: ({ onSelectionChange }: { onSelectionChange: (ids: string[], eligible: boolean) => void }) => {
    if (mocks.galleryMode === 'loading') return createElement('p', { role: 'status' }, '불러오는 중')
    if (mocks.galleryMode === 'error') return createElement('p', { role: 'alert' }, '기록을 불러오지 못했습니다')
    return createElement(Fragment, null,
      createElement('button', { type: 'button', onClick: () => onSelectionChange([firstId, secondId], true) }, 'gallery select two'),
    )
  },
}))
vi.mock('@/lib/services/history', () => ({ createCommonHistory: mocks.createCommonHistory }))

import { AnalyzeHomeCommonAnalysisModal } from './AnalyzeHomeCommonAnalysisModal'

afterEach(() => { cleanup(); mocks.createCommonHistory.mockReset(); mocks.galleryMode = 'ready' })

function renderModal(onSubmitted = vi.fn()) {
  return { onSubmitted, ...render(createElement(AnalyzeHomeCommonAnalysisModal, { open: true, returnFocusRef: { current: null }, onClose: vi.fn(), onSubmitted })) }
}

describe('AnalyzeHomeCommonAnalysisModal', () => {
  it('keeps one dialog selection instruction with a valid accessible description', () => {
    renderModal()
    const dialog = screen.getByRole('dialog', { name: '공통 분석 시작' })

    expect(screen.getAllByText('완료된 레퍼런스 분석을 2~5개 선택해 주세요.')).toHaveLength(1)
    expect(dialog.getAttribute('aria-labelledby')).toBe('home-common-analysis-dialog-title')
    expect(dialog.getAttribute('aria-describedby')).toBe('home-common-analysis-dialog-description')
    expect(document.getElementById('home-common-analysis-dialog-description')?.textContent).toBe('완료된 레퍼런스 분석을 2~5개 선택해 주세요.')
  })

  it('keeps the header and CTA fixed around a shrinkable gallery host with a non-interactive fade', () => {
    renderModal()
    const dialog = screen.getByRole('dialog', { name: '공통 분석 시작' })
    const galleryHost = screen.getByRole('button', { name: 'gallery select two' }).parentElement
    const submit = screen.getByRole('button', { name: '공통 분석 시작하기' })
    const footer = submit.closest('div.mt-2')
    const fadeLayer = footer?.querySelector('[aria-hidden="true"]')
    const ctaContent = submit.parentElement

    expect(dialog.className).toContain('flex')
    expect(dialog.className).toContain('flex-col')
    expect(dialog.className).toContain('max-h-[calc(100dvh-3rem)]')
    expect(dialog.className).toContain('overflow-hidden')
    expect(dialog.className).not.toContain('overflow-y-auto')
    expect(screen.getByText('공통 분석 시작').compareDocumentPosition(galleryHost as Node)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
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

  it('uses gallery History itemIds for the existing Common payload only after eligible selection', async () => {
    mocks.createCommonHistory.mockResolvedValue({ commonAnalysisId: '00000000-0000-4000-8000-000000000099' })
    const { onSubmitted } = renderModal()
    const submit = screen.getByRole('button', { name: '공통 분석 시작하기' }) as HTMLButtonElement
    expect(submit.disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'gallery select two' }))
    expect(submit.disabled).toBe(false)
    fireEvent.click(submit)
    await waitFor(() => expect(mocks.createCommonHistory).toHaveBeenCalledWith({ items: [{ itemType: 'REFERENCE', itemId: firstId }, { itemType: 'REFERENCE', itemId: secondId }], title: null }))
    expect(onSubmitted).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000099')
  })

  it('keeps the dialog open and reports a create failure', async () => {
    mocks.createCommonHistory.mockRejectedValue(new Error('unavailable'))
    renderModal()
    fireEvent.click(screen.getByRole('button', { name: 'gallery select two' }))
    fireEvent.click(screen.getByRole('button', { name: '공통 분석 시작하기' }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('공통 분석을 시작하지 못했습니다'))
    const count = screen.getByText('2개 선택됨')
    const error = screen.getByRole('alert')
    expect(count.compareDocumentPosition(error)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(error.parentElement).toBe(count.parentElement)
    expect(error.parentElement?.className).toContain('flex-col')
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('keeps the creation control disabled while gallery loading or error is visible', () => {
    mocks.galleryMode = 'loading'
    const { rerender } = renderModal()
    expect(screen.getByRole('status')).toBeTruthy()
    expect((screen.getByRole('button', { name: '공통 분석 시작하기' }) as HTMLButtonElement).disabled).toBe(true)
    mocks.galleryMode = 'error'
    rerender(createElement(AnalyzeHomeCommonAnalysisModal, { open: true, returnFocusRef: { current: null }, onClose: vi.fn(), onSubmitted: vi.fn() }))
    expect(screen.getByRole('alert').textContent).toContain('기록을 불러오지 못했습니다')
  })
})
