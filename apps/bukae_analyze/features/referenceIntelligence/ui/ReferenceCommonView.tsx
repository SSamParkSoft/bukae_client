'use client'

import type { CommonReferenceResultDto, CommonSelectedReferenceEmbedDto } from '@/lib/types/api/referenceIntelligence'
import type { CommonReferencePreviewSource, ReferencePlatform } from '@/lib/types/domain/referenceIntelligence'
import { ReferenceEmbed } from './ReferenceEmbed'

function platformLabel(platform: ReferencePlatform | null): string {
  if (platform === 'YOUTUBE') return 'YouTube Shorts'
  if (platform === 'INSTAGRAM') return 'Instagram'
  if (platform === 'TIKTOK') return 'TikTok'
  return ''
}

function ReferencePreviewPlaceholder({ platform }: { platform: ReferencePlatform | null }) {
  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.04]">
      <div className="aspect-[9/16] bg-gradient-to-br from-highlight/20 via-white/[0.06] to-black/30">
        <div className="flex h-full items-center justify-center px-3 text-center font-12-md text-white/55">{platformLabel(platform)} 미리보기 없음</div>
      </div>
      <p className="px-3 py-2 font-12-md text-white/65">{platformLabel(platform)}</p>
    </div>
  )
}

export function ReferenceCommonView({
  result,
  sourceIds,
  previewSources = [],
  selectedReferences,
}: {
  result: CommonReferenceResultDto
  sourceIds: string[]
  previewSources?: CommonReferencePreviewSource[]
  selectedReferences?: CommonSelectedReferenceEmbedDto[] | null
}) {
  return (
    <div className="space-y-5">
      {sourceIds.length > 0 ? (
        <section className="space-y-3" aria-label="기획 인사이트 레퍼런스 미리보기">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {sourceIds.map((sourceId) => {
              const selectedReference = selectedReferences?.find((reference) => reference.sourceId === sourceId)
              const platform = selectedReference?.platform ?? previewSources.find((source) => source.sourceId === sourceId)?.platform ?? null
              const fallback = <ReferencePreviewPlaceholder platform={platform} />
              return selectedReference?.platformVideoId ? (
                <ReferenceEmbed key={sourceId} platform={selectedReference.platform} platformVideoId={selectedReference.platformVideoId} fallback={fallback} />
              ) : <div key={sourceId}>{fallback}</div>
            })}
          </div>
        </section>
      ) : null}
      <section className="space-y-3" aria-labelledby="reference-common-insights-title">
        <h2 id="reference-common-insights-title" className="font-18-bd text-white">공통 인사이트</h2>
        {result.insights.map((insight, index) => (
          <article key={`${index}-${insight.title}`} className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
            <h3 className="font-16-bd text-white">{insight.title}</h3>
            <p className="mt-3 font-14-rg leading-relaxed text-white/80">{insight.concept}</p>
            <dl className="mt-4 space-y-3">
              <div><dt className="font-12-md text-highlight">추상화</dt><dd className="mt-1 font-13-rg leading-relaxed text-white/65">{insight.abstraction}</dd></div>
              <div><dt className="font-12-md text-highlight">재구성 의도</dt><dd className="mt-1 font-13-rg leading-relaxed text-white/65">{insight.creativeRecombination.intent}</dd></div>
              <div><dt className="font-12-md text-highlight">기대 효과</dt><dd className="mt-1 font-13-rg leading-relaxed text-white/65">{insight.creativeRecombination.expectedEffect}</dd></div>
              <div><dt className="font-12-md text-highlight">전이 방향</dt><dd className="mt-1 font-13-rg leading-relaxed text-white/65">{insight.transfer}</dd></div>
            </dl>
            <div className="mt-4 border-t border-white/10 pt-3">
              <h4 className="font-13-md text-[#e8fff7]">도출 근거</h4>
              <ul className="mt-2 space-y-1 font-13-rg text-white/65">
                {insight.evidence.map((evidence) => <li key={`${evidence.evidenceRef.referenceAnalysisId}-${evidence.evidenceRef.frameworkStageId}-${evidence.evidenceRef.observationSha256}`}><span>{evidence.evidenceRef.frameworkStageId} · {evidence.evidenceRef.startSec.toFixed(1)}초–{evidence.evidenceRef.endSec.toFixed(1)}초</span><span className="ml-2 text-white/45">{evidence.observation}</span></li>)}
              </ul>
            </div>
            {insight.externalEvidence && insight.externalEvidence.length > 0 ? (
              <details className="mt-4 rounded-lg border border-white/10 bg-black/10 p-3">
                <summary className="cursor-pointer font-13-md text-[#e8fff7]">근거와 출처</summary>
                <ul className="mt-3 space-y-2">
                  {insight.externalEvidence.map((evidence) => <li key={evidence.url} className="font-13-rg text-white/65"><p>{evidence.claim}</p><a href={evidence.url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-highlight underline underline-offset-2">{evidence.sourceTitle} · {evidence.publisher}</a></li>)}
                </ul>
              </details>
            ) : null}
          </article>
        ))}
      </section>
    </div>
  )
}
