import type { ReferencePlatform } from '@/lib/types/domain/referenceIntelligence'

export type EmbedCapability = 'AVAILABLE' | 'BLOCKED' | 'UNAVAILABLE' | 'UNSUPPORTED_SEEK'
export type TimestampNavigation =
  | { kind: 'EMBED_SEEK'; href: string }
  | { kind: 'UNSUPPORTED_SEEK' }

/**
 * Returns a client-side best-effort player URL. This is not Backend truth and
 * must never be treated as proof that a provider will embed or play the source.
 */
export function getTentativeEmbedUrl(platform: ReferencePlatform, platformVideoId: string): string | null {
  const id = platformVideoId.trim()
  if (!id) return null
  if (platform === 'YOUTUBE') return `https://www.youtube.com/embed/${encodeURIComponent(id)}`
  if (platform === 'INSTAGRAM') return `https://www.instagram.com/reel/${encodeURIComponent(id)}/embed`
  if (platform === 'TIKTOK') return `https://www.tiktok.com/player/v1/${encodeURIComponent(id)}`
  return null
}

export function getEmbedCapability(platform: ReferencePlatform, platformVideoId: string): EmbedCapability {
  return getTentativeEmbedUrl(platform, platformVideoId) ? 'AVAILABLE' : 'UNAVAILABLE'
}

export function getTimestampNavigation(platform: ReferencePlatform, platformVideoId: string, startTimeSec: number): TimestampNavigation {
  assertDisplayableSeconds(startTimeSec)
  if (platform === 'YOUTUBE') {
    const embedUrl = getTentativeEmbedUrl(platform, platformVideoId)
    if (embedUrl) return { kind: 'EMBED_SEEK', href: `${embedUrl}?start=${startTimeSec}` }
  }

  return { kind: 'UNSUPPORTED_SEEK' }
}

export function formatTimecode(seconds: number): string {
  assertDisplayableSeconds(seconds)
  const wholeSeconds = Math.floor(seconds)
  const minutes = Math.floor(wholeSeconds / 60)
  const remainder = String(wholeSeconds % 60).padStart(2, '0')
  const fraction = String(seconds).split('.')[1]
  return `${minutes}:${remainder}${fraction ? `.${fraction}` : ''}`
}

function assertDisplayableSeconds(seconds: number): void {
  if (!Number.isFinite(seconds) || seconds < 0) throw new RangeError('Reference timestamp must be a finite non-negative number')
}
