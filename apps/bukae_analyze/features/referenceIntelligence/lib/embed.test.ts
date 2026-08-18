import { describe, expect, it } from 'vitest'
import { formatTimecode, getEmbedCapability, getOfficialEmbedUrl, getTimestampNavigation } from './embed'

describe('official reference embeds', () => {
  it('creates official platform embeds only', () => {
    expect(getOfficialEmbedUrl('YOUTUBE', 'abc')).toBe('https://www.youtube.com/embed/abc')
    expect(getOfficialEmbedUrl('INSTAGRAM', 'reel-1')).toContain('instagram.com/reel/reel-1/embed')
    expect(getOfficialEmbedUrl('TIKTOK', 'video-1')).toContain('tiktok.com/player/v1/video-1')
    expect(getOfficialEmbedUrl('YOUTUBE', '')).toBeNull()
  })

  it('maps unavailable embeds explicitly and formats timecodes', () => {
    expect(getEmbedCapability('YOUTUBE', '')).toBe('UNAVAILABLE')
    expect(formatTimecode(65)).toBe('1:05')
    expect(formatTimecode(65.4)).toBe('1:05.4')
    expect(() => formatTimecode(-1)).toThrow(RangeError)
  })

  it('uses official embed seeking for YouTube and disables unsupported platform seeking', () => {
    expect(getTimestampNavigation('YOUTUBE', 'abc', 65)).toEqual({
      kind: 'EMBED_SEEK',
      href: 'https://www.youtube.com/embed/abc?start=65',
    })
    expect(getTimestampNavigation('YOUTUBE', 'abc', 65.4)).toEqual({
      kind: 'EMBED_SEEK',
      href: 'https://www.youtube.com/embed/abc?start=65.4',
    })
    expect(getTimestampNavigation('INSTAGRAM', 'reel-1', 65)).toEqual({ kind: 'UNSUPPORTED_SEEK' })
    expect(getTimestampNavigation('TIKTOK', 'video-1', 65)).toEqual({ kind: 'UNSUPPORTED_SEEK' })
  })
})
