'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Clock3 } from 'lucide-react'
import type { ReferencePlatform } from '@/lib/types/domain/referenceIntelligence'
import { formatTimecode, getTentativeEmbedUrl } from '../lib/embed'

export type ReferenceSeekRequest = { seconds: number; requestId: number }

export function ReferenceEmbed({ platform, platformVideoId, fitViewport = false, seekRequest, fallback }: { platform: ReferencePlatform; platformVideoId: string; fitViewport?: boolean; seekRequest?: ReferenceSeekRequest | null; fallback?: ReactNode }) {
  const [blocked, setBlocked] = useState(false)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const embedUrl = getTentativeEmbedUrl(platform, platformVideoId)
  const playerUrl = platform === 'YOUTUBE' && embedUrl ? `${embedUrl}?enablejsapi=1` : embedUrl

  useEffect(() => {
    if (!seekRequest) return
    const player = iframeRef.current?.contentWindow
    if (!player) return
    if (platform === 'YOUTUBE') player.postMessage(JSON.stringify({ event: 'command', func: 'seekTo', args: [seekRequest.seconds, true] }), 'https://www.youtube.com')
    if (platform === 'TIKTOK') player.postMessage({ 'x-tiktok-player': true, type: 'seekTo', value: seekRequest.seconds }, 'https://www.tiktok.com')
  }, [platform, seekRequest])

  if (!embedUrl || blocked) {
    if (fallback) return fallback
    return (
      <div role="status" className="flex h-[360px] items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] p-8 text-center">
        <div>
          <p className="font-15-md text-white">플랫폼에서 영상을 재생할 수 없습니다.</p>
          <p className="mt-2 font-13-rg text-white/60">분석 결과와 타임코드는 계속 확인할 수 있어요.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className={fitViewport ? 'mx-auto h-[min(640px,calc(100dvh-10rem))] max-w-full aspect-[9/16] overflow-hidden rounded-2xl border border-white/10 bg-black' : 'mx-auto w-full max-w-[360px] overflow-hidden rounded-2xl border border-white/10 bg-black'}>
        <iframe
          title="공식 플랫폼 레퍼런스 영상"
          ref={iframeRef}
          src={playerUrl ?? undefined}
          className={fitViewport ? 'h-full w-full' : 'aspect-[9/16] w-full'}
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          onErrorCapture={() => setBlocked(true)}
        />
      </div>
    </div>
  )
}

export function ReferenceTimecode({
  startTimeSec,
  endTimeSec,
  platform,
  platformVideoId,
  onSeek,
  tooltipDirection,
}: {
  startTimeSec: number
  endTimeSec: number
  platform?: ReferencePlatform
  platformVideoId?: string
  onSeek?: (seconds: number) => void
  tooltipDirection?: 'left' | 'right'
}) {
  const label = `${formatTimecode(startTimeSec)}–${formatTimecode(endTimeSec)}`
  const content = <><Clock3 aria-hidden size={14} strokeWidth={1.8} /><span className="text-white/65">타임스탬프</span><span>{label}</span></>
  const className = 'inline-flex items-center gap-1.5 rounded-full border border-highlight/35 bg-highlight/10 px-2.5 py-1 font-12-md text-highlight transition-colors hover:border-highlight hover:bg-highlight/20'
  if (!platform || !platformVideoId) return <span className={className}>{content}</span>

  if (onSeek && (platform === 'YOUTUBE' || platform === 'TIKTOK')) return <button type="button" aria-label={`타임스탬프 ${label}로 이동`} onClick={() => onSeek(startTimeSec)} className={className}>{content}</button>

  if (platform === 'YOUTUBE') {
    const href = `${getTentativeEmbedUrl(platform, platformVideoId)}?start=${startTimeSec}`
    return <a aria-label={`타임스탬프 ${label}`} className={className} href={href} target="_blank" rel="noreferrer">{content}</a>
  }

  if (platform === 'INSTAGRAM') return <span className="group relative inline-flex"><span aria-disabled="true" className={`${className} cursor-not-allowed opacity-60`}>{content}</span><span role="tooltip" className={`pointer-events-none absolute top-full z-10 mt-2 w-64 rounded-lg border border-white/10 bg-[#202020] px-3 py-2 font-12-rg text-white opacity-0 shadow-xl transition-opacity group-hover:opacity-100 ${tooltipDirection === 'right' ? 'left-0' : 'right-0'}`}>Instagram 공식 임베드는 타임스탬프 이동을 지원하지 않아요.</span></span>

  return <span aria-disabled="true" className={`${className} cursor-not-allowed opacity-60`} title="이 플랫폼에서는 타임스탬프 이동을 지원하지 않습니다.">{content}</span>
}
