import { describe, expect, it } from 'vitest'
import { getSupportedVideoPlatform, SupportedVideoUrlSchema, isSupportedVideoUrl } from './supportedVideoUrl'

describe('supported video url validation', () => {
  it('accepts individual short-form video URLs', () => {
    expect(isSupportedVideoUrl('https://www.youtube.com/shorts/28E6oSJV-20')).toBe(true)
    expect(isSupportedVideoUrl('https://www.youtube.com/watch?v=28E6oSJV-20')).toBe(true)
    expect(isSupportedVideoUrl('https://youtu.be/28E6oSJV-20')).toBe(true)
    expect(isSupportedVideoUrl('https://www.instagram.com/p/DYRlOgSTf01/')).toBe(true)
    expect(isSupportedVideoUrl('https://www.instagram.com/reel/DYRlOgSTf01/')).toBe(true)
    expect(isSupportedVideoUrl('https://www.instagram.com/reels/DX1gZqjPq9a/')).toBe(true)
    expect(isSupportedVideoUrl('https://www.tiktok.com/@bunnyv1n/video/7618931092099206418?is_from_webapp=1&sender_device=pc')).toBe(true)
  })

  it('rejects channel or profile URLs', () => {
    expect(isSupportedVideoUrl('https://www.youtube.com/@edmmer/shorts')).toBe(false)
    expect(isSupportedVideoUrl('https://www.instagram.com/edmmer/')).toBe(false)
    expect(isSupportedVideoUrl('https://www.instagram.com/brivvy_ai/reels/')).toBe(false)
    expect(isSupportedVideoUrl('https://www.tiktok.com/@bunnyv1n')).toBe(false)
  })

  it('returns the explicit platform for supported video URLs', () => {
    expect(getSupportedVideoPlatform('https://www.youtube.com/shorts/28E6oSJV-20')).toBe('YOUTUBE')
    expect(getSupportedVideoPlatform('https://www.instagram.com/reel/DYRlOgSTf01/')).toBe('INSTAGRAM')
    expect(getSupportedVideoPlatform('https://www.tiktok.com/@bunnyv1n/video/7618931092099206418')).toBe('TIKTOK')
    expect(getSupportedVideoPlatform('https://www.instagram.com/profile/')).toBeNull()
  })

  it('returns a channel-specific zod error for profile URLs', () => {
    const result = SupportedVideoUrlSchema.safeParse('https://www.instagram.com/edmmer/')

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe('채널 주소가 아니라 개별 영상 URL을 입력해주세요.')
    }
  })
})
