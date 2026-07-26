import { z } from 'zod'
import type { ProjectPlatform } from '@/lib/types/domain/projectHistory'

export const SUPPORTED_VIDEO_URL_ERROR_MESSAGE =
  '채널 주소가 아니라 개별 영상 URL을 입력해주세요.'

function getPathSegments(url: URL): string[] {
  return url.pathname.split('/').filter(Boolean)
}

function isYoutubeVideoUrl(url: URL): boolean {
  const hostname = url.hostname.toLowerCase().replace(/^www\./, '')
  const segments = getPathSegments(url)

  if (hostname === 'youtu.be') {
    return Boolean(segments[0])
  }

  if (hostname !== 'youtube.com' && hostname !== 'm.youtube.com') {
    return false
  }

  return (
    (segments[0] === 'shorts' && Boolean(segments[1])) ||
    (segments[0] === 'watch' && Boolean(url.searchParams.get('v')))
  )
}

function isInstagramVideoUrl(url: URL): boolean {
  const hostname = url.hostname.toLowerCase().replace(/^www\./, '')
  const segments = getPathSegments(url)

  if (hostname !== 'instagram.com') return false

  return ['p', 'reel', 'reels', 'tv'].includes(segments[0] ?? '') && Boolean(segments[1])
}

function isTiktokVideoUrl(url: URL): boolean {
  const hostname = url.hostname.toLowerCase().replace(/^www\./, '')
  const segments = getPathSegments(url)

  if (hostname !== 'tiktok.com') return false

  return Boolean(segments[0]?.startsWith('@') && segments[1] === 'video' && segments[2])
}

export function isSupportedVideoUrl(value: string): boolean {
  try {
    const url = new URL(value)

    return isYoutubeVideoUrl(url) || isInstagramVideoUrl(url) || isTiktokVideoUrl(url)
  } catch {
    return false
  }
}

export function getSupportedVideoPlatform(value: string): ProjectPlatform | null {
  try {
    const url = new URL(value)

    if (isYoutubeVideoUrl(url)) return 'YOUTUBE'
    if (isInstagramVideoUrl(url)) return 'INSTAGRAM'
    if (isTiktokVideoUrl(url)) return 'TIKTOK'
  } catch {
    return null
  }

  return null
}

export const SupportedVideoUrlSchema = z
  .string()
  .trim()
  .url('올바른 URL을 입력해주세요.')
  .refine(isSupportedVideoUrl, SUPPORTED_VIDEO_URL_ERROR_MESSAGE)

export function parseSupportedVideoUrl(value: string): string {
  return SupportedVideoUrlSchema.parse(value)
}
