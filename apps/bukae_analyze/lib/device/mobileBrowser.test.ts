import { describe, expect, it } from 'vitest'
import { isMobileBrowser } from './mobileBrowser'

const desktop = {
  userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Safari/605.1.15',
  innerWidth: 1440,
  maxTouchPoints: 0,
  hasCoarsePointer: false,
}

describe('isMobileBrowser', () => {
  it('uses the existing mobile user-agent rule', () => {
    expect(isMobileBrowser({ ...desktop, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile' })).toBe(true)
  })

  it('uses the coarse 767px viewport rule', () => {
    expect(isMobileBrowser({ ...desktop, innerWidth: 767, hasCoarsePointer: true })).toBe(true)
  })

  it('uses the touch-only 820px rule', () => {
    expect(isMobileBrowser({ ...desktop, innerWidth: 819, maxTouchPoints: 2 })).toBe(true)
  })

  it('keeps a desktop pointer and viewport outside the mobile rules', () => {
    expect(isMobileBrowser(desktop)).toBe(false)
  })
})
