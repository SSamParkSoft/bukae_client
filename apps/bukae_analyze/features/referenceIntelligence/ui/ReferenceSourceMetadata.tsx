'use client'

import { useId, useLayoutEffect, useRef, useState } from 'react'
import { ChevronDown, Clock3, Eye, Heart, MessageCircle } from 'lucide-react'
import type { ReferenceAnalysis } from '@/lib/types/domain/referenceIntelligence'
import { formatSourceMetric } from '@/features/projectHistory/lib/sourceMetadata'
import { formatReferenceTime } from '../lib/referenceReport'

type Props = Pick<ReferenceAnalysis, 'platform' | 'platformVideoId' | 'durationSec' | 'sourceMetadata'>

function SourceCaption({ caption }: { caption: string }) {
  const id = useId()
  const ref = useRef<HTMLParagraphElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [overflows, setOverflows] = useState(false)
  const [heights, setHeights] = useState({ collapsed: 0, expanded: 0 })

  useLayoutEffect(() => {
    const paragraph = ref.current
    if (!paragraph) return
    const measure = () => {
      // Hidden tab panels have no layout; zero measurements must not collapse their saved caption.
      if (paragraph.getClientRects().length === 0) return
      // Measure the unclipped paragraph so both directions animate to real heights.
      const lineHeight = Number.parseFloat(window.getComputedStyle(paragraph).lineHeight)
      const limit = Number.isFinite(lineHeight) ? lineHeight : paragraph.clientHeight
      const nextOverflows = paragraph.scrollHeight > limit + 1
      const fullHeight = paragraph.scrollHeight
      setHeights((previous) => previous.collapsed === limit && previous.expanded === fullHeight
        ? previous : { collapsed: limit, expanded: fullHeight })
      setOverflows(nextOverflows)
      if (!nextOverflows) setExpanded(false)
    }
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(paragraph)
    window.addEventListener('resize', measure)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  return (
    <div>
      <div id={id} style={{ height: heights.collapsed ? (expanded ? heights.expanded : heights.collapsed) : '1lh' }} className="overflow-hidden font-16-rg leading-relaxed transition-[height] duration-200 ease-out motion-reduce:transition-none">
        <p ref={ref} className="whitespace-pre-wrap break-words text-white/85">{caption}</p>
      </div>
      {overflows ? (
        <button type="button" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded((value) => !value)} className="group mt-2 inline-flex items-center gap-1 rounded px-1 py-1 -ml-1 font-14-rg text-white/55 transition-[color,background-color,transform] duration-200 hover:bg-white/5 hover:text-white active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/60 motion-reduce:transition-none motion-reduce:active:scale-100">
          <span>{expanded ? '접기' : '더보기'}</span>
          <ChevronDown aria-hidden size={14} className={`shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none ${expanded ? 'rotate-180' : ''}`} />
        </button>
      ) : null}
    </div>
  )
}

export function ReferenceSourceMetadata({ platform, platformVideoId, durationSec, sourceMetadata }: Props) {
  // YouTube separates the source title from the description, which may contain only hashtags.
  // Keep both source fields; the editable analysis title is not the original video title.
  const sourceText = platform === 'YOUTUBE'
    ? [sourceMetadata?.title, sourceMetadata?.description].filter((text) => text?.trim()).join('\n\n')
    : sourceMetadata?.caption
  const caption = sourceText?.trim() ? sourceText : null
  const collectedAt = sourceMetadata?.collectedAt
  const date = collectedAt && !Number.isNaN(Date.parse(collectedAt))
    ? new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(collectedAt)).replaceAll('-', '.')
    : null
  const metrics = [
    { label: '영상 길이', Icon: Clock3, value: durationSec == null ? null : formatReferenceTime(durationSec) },
    { label: '좋아요', Icon: Heart, value: sourceMetadata?.likeCount == null ? null : formatSourceMetric(sourceMetadata.likeCount) },
    { label: '댓글', Icon: MessageCircle, value: sourceMetadata?.commentCount == null ? null : formatSourceMetric(sourceMetadata.commentCount) },
    { label: '조회수', Icon: Eye, value: sourceMetadata?.viewCount == null ? null : formatSourceMetric(sourceMetadata.viewCount) },
  ].filter((metric) => metric.value !== null)
  if (!caption && !date && metrics.length === 0) return null

  return (
    <section aria-label="원본 콘텐츠" className="min-w-0 space-y-3">
      {caption ? <SourceCaption key={`${platform}:${platformVideoId}:${caption}`} caption={caption} /> : null}
      {date ? <p className="font-12-rg text-white/40">{date} 수집</p> : null}
      {metrics.length > 0 ? (
        <ul aria-label="원본 영상 정보" className="flex flex-wrap items-center gap-x-5 gap-y-2 font-14-rg text-white/60">
          {metrics.map(({ label, Icon, value }) => <li key={label} aria-label={`${label} ${value}`} className="flex items-center gap-1.5"><Icon aria-hidden size={17} className="shrink-0 text-white/40" /><span>{value}</span></li>)}
        </ul>
      ) : null}
    </section>
  )
}
