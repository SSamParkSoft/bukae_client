import type { ReferencePlatform } from '@/lib/types/domain/referenceIntelligence'

export type EmbedCapability = 'AVAILABLE' | 'BLOCKED' | 'UNAVAILABLE' | 'UNSUPPORTED_SEEK'
export type TimestampNavigation =
  | { kind: 'EMBED_SEEK'; href: string }
  | { kind: 'UNSUPPORTED_SEEK' }

export function getOfficialEmbedUrl(platform: ReferencePlatform, platformVideoId: string): string | null {
  const id = platformVideoId.trim()
  if (!id) return null
  if (platform === 'YOUTUBE') return `https://www.youtube.com/embed/${encodeURIComponent(id)}`
  if (platform === 'INSTAGRAM') return `https://www.instagram.com/reel/${encodeURIComponent(id)}/embed`
  if (platform === 'TIKTOK') return `https://www.tiktok.com/player/v1/${encodeURIComponent(id)}`
  return null
}

export function getEmbedCapability(platform: ReferencePlatform, platformVideoId: string): EmbedCapability {
  return getOfficialEmbedUrl(platform, platformVideoId) ? 'AVAILABLE' : 'UNAVAILABLE'
}

export function getTimestampNavigation(platform: ReferencePlatform, platformVideoId: string, startTimeSec: number): TimestampNavigation {
  if (platform === 'YOUTUBE') {
    const embedUrl = getOfficialEmbedUrl(platform, platformVideoId)
    if (embedUrl) return { kind: 'EMBED_SEEK', href: `${embedUrl}?start=${Math.max(0, Math.floor(startTimeSec))}` }
  }

  return { kind: 'UNSUPPORTED_SEEK' }
}

export function formatTimecode(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds))
  const minutes = Math.floor(safeSeconds / 60)
  return `${minutes}:${String(safeSeconds % 60).padStart(2, '0')}`
}
