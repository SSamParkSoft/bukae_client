// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { HomeFooter } from './HomeFooter'

afterEach(() => cleanup())

describe('HomeFooter', () => {
  it('renders the exact business identity and keeps legal links', () => {
    render(createElement(HomeFooter))

    expect(screen.getByText('주식회사 콘텐트럭')).toBeTruthy()
    expect(screen.getByText('박종인')).toBeTruthy()
    expect(screen.getByText('614-87-03791')).toBeTruthy()
    expect(screen.getByText('경기도 안산시 상록구 한양대학로 55, 제5공학관 지하1층 소프트웨어창업실 2호(사동)')).toBeTruthy()
    expect(screen.getByText('ceo@contentruck.co.kr')).toBeTruthy()
    expect(screen.getByText('0507-1397-3486')).toBeTruthy()
    expect(screen.getByText('© 2026 contentruck(콘텐트럭). All rights reserved.')).toBeTruthy()
    expect(screen.getByRole('separator')).toBeTruthy()

    const terms = screen.getByRole('link', { name: '이용약관' })
    const privacy = screen.getByRole('link', { name: '개인정보처리방침' })
    const refund = screen.getByRole('link', { name: '환불정책' })
    const email = screen.getByRole('link', { name: 'ceo@contentruck.co.kr' })
    const phone = screen.getByRole('link', { name: '0507-1397-3486' })
    expect(terms.getAttribute('href')).toBe('https://jasper-chiller-0f4.notion.site/contentruck-368e1d5d75678028bd59fb0f236574a1?source=copy_link')
    expect(privacy.getAttribute('href')).toBe('https://jasper-chiller-0f4.notion.site/contentruck-368e1d5d7567805ca152d081a9561699?source=copy_link')
    expect(refund.getAttribute('href')).toBe('https://jasper-chiller-0f4.notion.site/contentruck-3a9e1d5d756780e0816fd5d0e2598a5c?source=copy_link')
    expect(terms.getAttribute('target')).toBe('_blank')
    expect(terms.getAttribute('rel')).toBe('noopener noreferrer')
    expect(privacy.getAttribute('target')).toBe('_blank')
    expect(privacy.getAttribute('rel')).toBe('noopener noreferrer')
    expect(refund.getAttribute('target')).toBe('_blank')
    expect(refund.getAttribute('rel')).toBe('noopener noreferrer')
    expect(email.getAttribute('href')).toBe('mailto:ceo@contentruck.co.kr')
    expect(phone.getAttribute('href')).toBe('tel:0507-1397-3486')
  })

  it('does not expose a PG CTA or positioned footer contract', () => {
    render(createElement(HomeFooter))

    expect(screen.queryByRole('link', { name: /결제|PG/ })).toBeNull()
    const footer = screen.getByRole('contentinfo')
    const card = footer.firstElementChild as HTMLElement
    expect(footer.className).not.toMatch(/fixed|sticky|absolute/)
    expect(card.className).not.toMatch(/fixed|sticky|absolute/)
    expect(card.className).not.toMatch(/border|bg-|shadow|backdrop|rounded/)
  })
})
