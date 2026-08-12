'use client'

import type { CommonReferenceResultDto } from '@/lib/types/api/referenceIntelligence'
import type { CommonThumbnailMosaicSlot } from '@/lib/types/domain/referenceIntelligence'

function platformLabel(platform: CommonThumbnailMosaicSlot['platform']): string {
  if (platform === 'YOUTUBE') return 'YouTube Shorts'
  if (platform === 'INSTAGRAM') return 'Instagram'
  return 'TikTok'
}

export function ReferenceCommonView({
  result,
  thumbnailMosaic = [],
}: {
  result: CommonReferenceResultDto
  thumbnailMosaic?: CommonThumbnailMosaicSlot[]
}) {
  return (
    <div className="space-y-5">
      {thumbnailMosaic.length > 0 ? (
        <section className="space-y-3" aria-label="공통 분석 레퍼런스 미리보기">
          <h2 className="font-18-bd text-white">분석한 레퍼런스</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {thumbnailMosaic.map((slot) => (
              <div key={slot.sourceId} className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.04]">
                <div className="aspect-[9/16] bg-gradient-to-br from-highlight/20 via-white/[0.06] to-black/30">
                  {slot.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={slot.thumbnailUrl} alt={`${platformLabel(slot.platform)} 레퍼런스 썸네일`} className="h-full w-full object-cover" loading="lazy" decoding="async" />
                  ) : (
                    <div className="flex h-full items-center justify-center px-3 text-center font-12-md text-white/55">{platformLabel(slot.platform)} 미리보기 없음</div>
                  )}
                </div>
                <p className="px-3 py-2 font-12-md text-white/65">{platformLabel(slot.platform)}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}
      <section className="space-y-3">
        <h2 className="font-18-bd text-white">같은 역할에서 발견한 패턴</h2>
        {result.patterns.map((pattern) => <article key={pattern.patternId} className="rounded-xl border border-white/10 bg-white/[0.04] p-4"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-15-md text-white">{pattern.semanticRole}</h3><span className="font-12-md text-highlight">{pattern.frequency}개 레퍼런스</span></div><p className="mt-2 font-14-rg text-white/75">{pattern.sharedMeaning}</p><p className="mt-2 font-13-rg text-white/55">{pattern.effect}</p></article>)}
      </section>
      <section className="space-y-3">
        <h2 className="font-18-bd text-white">다른 표현 방식</h2>
        {result.alternatives.map((alternative, index) => <article key={`${alternative.semanticRole}-${index}`} className="rounded-xl border border-white/10 bg-white/[0.04] p-4"><h3 className="font-15-md text-white">{alternative.semanticRole}</h3><p className="mt-2 font-14-rg text-white/75">{alternative.expression}</p><p className="mt-1 font-13-rg text-white/55">{alternative.difference}</p></article>)}
      </section>
      <section className="space-y-3">
        <h2 className="font-18-bd text-white">레퍼런스별 확장</h2>
        {result.sourceSummaries.map((summary) => <article key={summary.sourceId} className="rounded-xl border border-white/10 bg-white/[0.04] p-4"><h3 className="font-14-md text-white">{summary.sourceId}</h3><ol className="mt-2 space-y-1 font-13-rg text-white/70">{summary.summary3Lines.map((line, index) => <li key={`${index}-${line}`}>{index + 1}. {line}</li>)}</ol><div className="mt-3 space-y-2 border-l border-highlight/40 pl-3">{summary.frameworkTree.map((node) => <div key={node.stepId}><p className="font-13-md text-highlight">{node.title} · {node.primaryRole}</p><p className="font-12-rg text-white/60">{node.secondaryRoles.join(' · ')}</p></div>)}</div></article>)}
      </section>
    </div>
  )
}
