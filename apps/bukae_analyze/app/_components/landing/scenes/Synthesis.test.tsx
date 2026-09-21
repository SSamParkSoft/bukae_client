// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const scrollTrigger = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: scrollTrigger }))

vi.mock('../components', () => ({
  Icon: () => <svg aria-hidden="true" />,
  Kicker: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
  VideoCard: ({ type }: { type?: string }) => <div data-video-type={type} />,
}))

import Synthesis from './Synthesis'

afterEach(cleanup)

describe('Synthesis insights', () => {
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
        name: '오래 앉기보다, 제대로 기억하는 공부법',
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
        name: 'AI 질문, 틀린 자세와 바른 자세로 비교하기',
      }),
    ).toBeTruthy()
    expect(screen.getByLabelText('A 주제 × B 표현 방식')).toBeTruthy()

    fireEvent.click(switchButton)

    expect(
      screen.getByRole('heading', {
        name: '운동 자세, 질문에서 원인과 교정법 찾기',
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
        name: '운동 자세, 질문에서 원인과 교정법 찾기',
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
