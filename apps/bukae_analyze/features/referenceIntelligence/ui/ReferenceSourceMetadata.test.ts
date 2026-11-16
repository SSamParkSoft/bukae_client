// @vitest-environment jsdom

import { createElement } from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ReferenceSourceMetadata } from './ReferenceSourceMetadata'

let resize: () => void
let contentHeight = 26

beforeEach(() => {
  contentHeight = 26
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { resize = callback }
    observe() {}
    disconnect() {}
  })
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(function (this: HTMLElement) {
    return (this.closest('[hidden]') ? [] : [new DOMRect(0, 0, 320, contentHeight)]) as unknown as DOMRectList
  })
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(() => contentHeight)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(26)
  const getComputedStyle = window.getComputedStyle.bind(window)
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element) => {
    const style = getComputedStyle(element)
    style.lineHeight = '26px'
    return style
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const base = { platform: 'INSTAGRAM' as const, platformVideoId: 'video', durationSec: 75 }

describe('ReferenceSourceMetadata', () => {
  it.each([
    ['피식대학 참교육하는 오스틴', '#shorts #피식대학 #메코클 #오스틴', '피식대학 참교육하는 오스틴\n\n#shorts #피식대학 #메코클 #오스틴'],
    ['원본 제목', undefined, '원본 제목'],
    [' \n ', '설명만 있는 영상', '설명만 있는 영상'],
  ])('preserves YouTube source title and description independently', (title, description, expected) => {
    render(createElement(ReferenceSourceMetadata, {
      ...base, platform: 'YOUTUBE', sourceMetadata: { title, description },
    }))
    expect(screen.getByRole('region', { name: '원본 콘텐츠' }).querySelector('p')?.textContent).toBe(expected)
  })

  it.each(['INSTAGRAM', 'TIKTOK', 'YOUTUBE'] as const)('uses %s source text and KST collection date, preserving zero metrics in order', (platform) => {
    render(createElement(ReferenceSourceMetadata, {
      ...base, platform,
      sourceMetadata: { caption: '원문\n  캡션', description: '유튜브 설명', collectedAt: '2026-10-27T16:00:00Z', likeCount: 0, commentCount: 12345, viewCount: 100000000 },
    }))
    const caption = screen.getByText(platform === 'YOUTUBE' ? '유튜브 설명' : '원문 캡션')
    expect(caption.textContent).toBe(platform === 'YOUTUBE' ? '유튜브 설명' : '원문\n  캡션')
    expect(caption.classList.contains('whitespace-pre-wrap')).toBe(true)
    expect(screen.getByText('2026.10.28 수집')).toBeTruthy()
    const metrics = screen.getByRole('list', { name: '원본 영상 정보' })
    expect(Array.from(metrics.children, (child) => child.textContent)).toEqual(['01:15', '0', '1.2만', '1억'])
    expect(screen.queryByRole('button', { name: '더보기' })).toBeNull()
  })

  it('keeps duration for old responses and omits blank caption, invalid date and null metrics', () => {
    const view = render(createElement(ReferenceSourceMetadata, base))
    expect(screen.getByLabelText('영상 길이 01:15')).toBeTruthy()
    view.rerender(createElement(ReferenceSourceMetadata, { ...base, durationSec: null, sourceMetadata: { caption: ' \n ', collectedAt: 'invalid', likeCount: null } }))
    expect(view.container.textContent).toBe('')
    view.rerender(createElement(ReferenceSourceMetadata, { ...base, sourceMetadata: null }))
    expect(screen.getByLabelText('영상 길이 01:15')).toBeTruthy()
  })

  it('omits missing platform text rather than substituting another platform field', () => {
    const view = render(createElement(ReferenceSourceMetadata, { ...base, sourceMetadata: { description: '타 플랫폼 필드' } }))
    expect(screen.queryByText('타 플랫폼 필드')).toBeNull()
    view.rerender(createElement(ReferenceSourceMetadata, { ...base, platform: 'YOUTUBE', sourceMetadata: { caption: '타 플랫폼 필드' } }))
    expect(screen.queryByText('타 플랫폼 필드')).toBeNull()
  })

  it('does not offer expansion for long text that fits the rendered area', () => {
    render(createElement(ReferenceSourceMetadata, { ...base, sourceMetadata: { caption: '긴 원문 '.repeat(100) } }))
    expect(screen.queryByRole('button', { name: '더보기' })).toBeNull()
  })

  it('preserves expanded caption when its tab is hidden and measured with zero height', () => {
    contentHeight = 78
    const props = { ...base, sourceMetadata: { caption: '여러 줄 원본 캡션' } }
    const view = render(createElement('div', { hidden: false }, createElement(ReferenceSourceMetadata, props)))
    fireEvent.click(screen.getByRole('button', { name: '더보기' }))
    const button = screen.getByRole('button', { name: '접기' })
    const caption = document.getElementById(button.getAttribute('aria-controls')!)!
    expect(caption.style.height).toBe('78px')

    view.rerender(createElement('div', { hidden: true }, createElement(ReferenceSourceMetadata, props)))
    contentHeight = 0
    act(() => resize())
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(caption.style.height).toBe('78px')

    contentHeight = 78
    view.rerender(createElement('div', { hidden: false }, createElement(ReferenceSourceMetadata, props)))
    act(() => resize())
    expect(screen.getByRole('button', { name: '접기' })).toBe(button)
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(caption.style.height).toBe('78px')
  })

  it('uses measured overflow, resets on text/source changes, and removes disclosure when resize fits', () => {
    contentHeight = 52
    const props = { ...base, sourceMetadata: { caption: '짧아도 실제 화면에서 넘치는 원문' } }
    const view = render(createElement(ReferenceSourceMetadata, props))
    let button = screen.getByRole('button', { name: '더보기' })
    const caption = document.getElementById(button.getAttribute('aria-controls')!)!
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(caption.style.height).toBe('26px')
    fireEvent.click(button)
    button = screen.getByRole('button', { name: '접기' })
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(button.querySelector('svg')?.classList.contains('rotate-180')).toBe(true)
    expect(caption.style.height).toBe('52px')
    fireEvent.click(button)
    expect(screen.getByRole('button', { name: '더보기' }).getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: '더보기' }))
    view.rerender(createElement(ReferenceSourceMetadata, { ...props, platformVideoId: 'another' }))
    expect(screen.getByRole('button', { name: '더보기' }).getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: '더보기' }))
    view.rerender(createElement(ReferenceSourceMetadata, { ...props, platformVideoId: 'another', sourceMetadata: { caption: '바뀐 원문' } }))
    expect(screen.getByRole('button', { name: '더보기' }).getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: '더보기' }))
    contentHeight = 26
    act(() => resize())
    expect(screen.queryByRole('button', { name: '접기' })).toBeNull()
    expect(screen.getByText('바뀐 원문').parentElement?.style.height).toBe('26px')
    contentHeight = 52
    act(() => resize())
    expect(screen.getByRole('button', { name: '더보기' })).toBeTruthy()
  })
})
