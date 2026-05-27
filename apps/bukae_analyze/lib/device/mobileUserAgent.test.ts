import { describe, expect, it } from 'vitest'
import { isMobileUserAgent } from './mobileUserAgent'

describe('isMobileUserAgent', () => {
  it('detects common mobile browsers', () => {
    expect(isMobileUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148')).toBe(true)
    expect(isMobileUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36')).toBe(true)
  })

  it('does not detect desktop browsers or missing user agents as mobile', () => {
    expect(isMobileUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 Safari/537.36')).toBe(false)
    expect(isMobileUserAgent(null)).toBe(false)
    expect(isMobileUserAgent(undefined)).toBe(false)
  })
})
