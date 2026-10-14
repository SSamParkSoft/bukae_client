// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const scrollTrigger = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: scrollTrigger }))

vi.mock('../components', () => ({
  Icon: () => <svg aria-hidden="true" />,
  Kicker: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
  VideoCard: ({ type }: { type?: string }) => <div data-video-type={type} />,
}))

import Synthesis from './Synthesis'

let resizeCallback: ResizeObserverCallback
const disconnect = vi.fn()

beforeEach(() => {
  disconnect.mockClear()
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: ResizeObserverCallback) { resizeCallback = callback }
    observe = vi.fn()
    disconnect = disconnect
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('Synthesis insights', () => {
  it('matches preview rows to their tallest content and shrinks them after reflow', () => {
    let copyHeight = 140
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains('insight-card-copy')) {
        return this.textContent?.includes('두 영상의 전개 순서') ? copyHeight : 100
      }
      if (this.classList.contains('framework-flow')) return 60
      return 54
    })
    const { container, unmount } = render(<Synthesis />)
    const results = container.querySelector<HTMLElement>('.insight-results')!

    expect(results.style.getPropertyValue('--insight-copy-height')).toBe('140px')
    expect(results.style.getPropertyValue('--insight-visual-height')).toBe('60px')

    fireEvent.click(screen.getAllByRole('button', { name: '기획 예시' })[1])
    expect(results.style.getPropertyValue('--insight-copy-height')).toBe('140px')

    copyHeight = 90
    resizeCallback([], {} as ResizeObserver)
    expect(results.style.getPropertyValue('--insight-copy-height')).toBe('100px')
    unmount()
    expect(disconnect).toHaveBeenCalledOnce()
  })

  it('starts collapsed and opens each card independently', () => {
    const { container } = render(<Synthesis />)
    const toggles = screen.getAllByRole('button', { name: '기획 예시' })
    const contents = container.querySelectorAll('.insight-disclosure-content')

    expect(toggles).toHaveLength(3)
    expect(contents).toHaveLength(3)
    toggles.forEach((toggle, index) => {
      expect(toggle.getAttribute('aria-expanded')).toBe('false')
      expect(toggle.getAttribute('aria-controls')).toBe(contents[index]?.id)
      expect(contents[index]?.getAttribute('aria-hidden')).toBe('true')
      expect(contents[index]?.hasAttribute('inert')).toBe(true)
    })

    fireEvent.click(toggles[1] as HTMLElement)

    expect(toggles[0]?.getAttribute('aria-expanded')).toBe('false')
    expect(toggles[1]?.getAttribute('aria-expanded')).toBe('true')
    expect(toggles[2]?.getAttribute('aria-expanded')).toBe('false')
    expect(contents[0]?.getAttribute('aria-hidden')).toBe('true')
    expect(contents[1]?.getAttribute('aria-hidden')).toBe('false')
    expect(contents[1]?.hasAttribute('inert')).toBe(false)
    expect(contents[2]?.getAttribute('aria-hidden')).toBe('true')
    expect(
      screen.getByRole('heading', {
        name: '퇴근 후 5분, 책상 정리하기',
      }),
    ).toBeTruthy()
  })

  it('preserves the selected transfer combination across close and reopen', () => {
    render(<Synthesis />)
    const disclosureToggles = screen.getAllByRole('button', {
      name: '기획 예시',
    })

    fireEvent.click(disclosureToggles[0] as HTMLElement)

    const switchButton = screen.getByRole('button', {
      name: '주제와 표현 방식 바꾸기',
    })
    expect(
      screen.getByRole('heading', {
        name: '10분 저녁, 만들기 전과 후를 비교하기',
      }),
    ).toBeTruthy()
    expect(screen.getByLabelText('A 주제 × B 표현 방식')).toBeTruthy()

    fireEvent.click(switchButton)

    expect(
      screen.getByRole('heading', {
        name: '스트레칭, 준비부터 동작 순서까지 보여주기',
      }),
    ).toBeTruthy()
    expect(screen.getByLabelText('B 주제 × A 표현 방식')).toBeTruthy()

    fireEvent.click(disclosureToggles[0] as HTMLElement)
    expect(disclosureToggles[0]?.getAttribute('aria-expanded')).toBe('false')
    expect(
      screen.queryByRole('button', { name: '주제와 표현 방식 바꾸기' }),
    ).toBeNull()

    fireEvent.click(disclosureToggles[0] as HTMLElement)
    expect(
      screen.getByRole('heading', {
        name: '스트레칭, 준비부터 동작 순서까지 보여주기',
      }),
    ).toBeTruthy()
    expect(disclosureToggles[1]?.getAttribute('aria-expanded')).toBe('false')
    expect(disclosureToggles[2]?.getAttribute('aria-expanded')).toBe('false')
  })

  it('keeps transfer variants mounted and removes the old detail panel', () => {
    const { container } = render(<Synthesis />)
    const variants = container.querySelectorAll('.transfer-variant')
    const examples = container.querySelectorAll('.transfer-example')

    expect(container.querySelectorAll('.insight-card-preview')).toHaveLength(3)
    expect(variants).toHaveLength(2)
    expect(examples).toHaveLength(2)
    expect(variants[0]?.getAttribute('aria-hidden')).toBe('false')
    expect(variants[1]?.getAttribute('aria-hidden')).toBe('true')
    expect(examples[0]?.getAttribute('aria-hidden')).toBe('false')
    expect(examples[1]?.getAttribute('aria-hidden')).toBe('true')
    expect(container.querySelector('.ideas')).toBeNull()
    expect(container.querySelector('.expanded-idea')).toBeNull()
  })
})
