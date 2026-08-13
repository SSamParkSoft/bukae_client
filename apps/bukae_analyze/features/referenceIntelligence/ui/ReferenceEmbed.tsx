'use client'

import { useState } from 'react'
import type { ReferencePlatform } from '@/lib/types/domain/referenceIntelligence'
import { formatTimecode, getOfficialEmbedUrl } from '../lib/embed'

export function ReferenceEmbed({ platform, platformVideoId }: { platform: ReferencePlatform; platformVideoId: string }) {
  const [blocked, setBlocked] = useState(false)
  const embedUrl = getOfficialEmbedUrl(platform, platformVideoId)

  if (!embedUrl || blocked) {
    return (
      <div role="status" className="flex h-[360px] items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] p-8 text-center">
        <div>
          <p className="font-15-md text-white">공식 플랫폼에서 영상을 재생할 수 없습니다.</p>
          <p className="mt-2 font-13-rg text-white/60">분석 결과와 타임코드는 계속 확인할 수 있어요.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-black">
        <iframe
          title="공식 플랫폼 레퍼런스 영상"
          src={embedUrl}
          className="aspect-video w-full"
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          onError={() => setBlocked(true)}
        />
      </div>
      <p className="font-12-rg text-white/50">
        공식 임베드에서는 플랫폼 정책에 따라 타임코드 이동이 지원되지 않을 수 있습니다.
      </p>
    </div>
  )
}

export function ReferenceTimecode({
  startTimeSec,
  endTimeSec,
  platform,
  platformVideoId,
}: {
  startTimeSec: number
  endTimeSec: number
  platform?: ReferencePlatform
  platformVideoId?: string
}) {
  const label = `${formatTimecode(startTimeSec)}–${formatTimecode(endTimeSec)}`
  if (!platform || !platformVideoId) return <span className="font-12-md text-highlight">{label}</span>

  if (platform === 'YOUTUBE') {
    const href = `${getOfficialEmbedUrl(platform, platformVideoId)}?start=${Math.max(0, Math.floor(startTimeSec))}`
    return <a className="font-12-md text-highlight underline-offset-4 hover:underline" href={href} target="_blank" rel="noreferrer">{label}</a>
  }

  return <span aria-disabled="true" className="font-12-md text-highlight/60" title="이 플랫폼에서는 타임코드 이동을 지원하지 않습니다.">{label}</span>
}
