'use client'

import type { ReferenceAnalysis } from '@/lib/types/domain/referenceIntelligence'
import { ReferenceEmbed, ReferenceTimecode } from './ReferenceEmbed'

const STYLE_LABELS: Record<string, string> = {
  camera: '카메라',
  composition: '구도',
  editing: '편집',
  caption: '자막',
  bgm: '배경음악',
  soundEffects: '효과음',
  emotion: '감정',
}

const OVERALL_STYLE_LABELS: Record<string, string> = {
  summary: '전체 요약',
  visualTone: '시각적 톤',
  editingRhythm: '편집 리듬',
  captionStrategy: '자막 전략',
  soundStrategy: '사운드 전략',
  emotionalArc: '감정 곡선',
}

export function ReferenceIndividualView({ analysis }: { analysis: ReferenceAnalysis }) {
  const result = analysis.result
  if (!result) return null

  return (
    <div className="space-y-8">
      <ReferenceEmbed platform={analysis.platform} platformVideoId={analysis.platformVideoId} />
      <section aria-labelledby="reference-summary-title" className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
        <h2 id="reference-summary-title" className="font-18-bd text-white">핵심 요약</h2>
        <p className="mt-4 font-14-rg leading-relaxed text-white/80">{result.videoSummary.content}</p>
        <p className="mt-3 font-14-rg leading-relaxed text-white/65">{result.videoSummary.flow}</p>
        <ol className="mt-4 space-y-2 font-14-rg leading-relaxed text-white/80">
          {result.videoSummary.threeLineSummary.map((line, index) => <li key={`${index}-${line}`}><span className="mr-2 text-highlight">{index + 1}.</span>{line}</li>)}
        </ol>
      </section>
      <section aria-labelledby="reference-transcript-title" className="space-y-3">
        <h2 id="reference-transcript-title" className="font-18-bd text-white">통합 대본</h2>
        {result.transcriptSegments.map((segment) => (
          <article key={segment.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <ReferenceTimecode
              startTimeSec={segment.startSec}
              endTimeSec={segment.endSec}
              platform={analysis.platform}
              platformVideoId={analysis.platformVideoId}
            />
            <p className="mt-2 font-14-rg leading-relaxed text-white/80">{segment.text}</p>
          </article>
        ))}
      </section>
      <section aria-labelledby="reference-framework-title" className="space-y-4">
        <h2 id="reference-framework-title" className="font-18-bd text-white">영상 프레임워크</h2>
        {result.frameworkStages.map((stage) => (
          <article key={stage.id} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-16-bd text-white">{stage.name}</h3>
              </div>
              <ReferenceTimecode
                startTimeSec={stage.startSec}
                endTimeSec={stage.endSec}
                platform={analysis.platform}
                platformVideoId={analysis.platformVideoId}
              />
            </div>
            <p className="mt-3 max-w-xl font-14-rg leading-relaxed text-white/75">{stage.contentSummary}</p>
            {stage.transcriptSegmentIds.length > 0 && (
              <p className="mt-3 font-12-rg text-white/50">연결된 대본 {stage.transcriptSegmentIds.length}개</p>
            )}
            <div className="mt-5 grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-2">
              {Object.entries(stage.style).map(([key, observations]) => (
                <div key={key}>
                  <h4 className="font-13-md text-highlight">{STYLE_LABELS[key] ?? key}</h4>
                  <ul className="mt-1 space-y-1 font-12-rg text-white/65">
                    {observations.length > 0 ? observations.map((observation) => (
                      <li key={`${key}-${observation.startSec}-${observation.description}`}>
                        {observation.description}
                      </li>
                    )) : <li>기록 없음</li>}
                  </ul>
                </div>
              ))}
            </div>
          </article>
        ))}
      </section>
      <section aria-labelledby="reference-style-title" className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
        <h2 id="reference-style-title" className="font-18-bd text-white">전체 스타일</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {Object.entries(result.overallStyle).map(([key, value]) => <div key={key}><h3 className="font-13-md text-highlight">{OVERALL_STYLE_LABELS[key] ?? key}</h3><p className="mt-1 font-13-rg text-white/70">{value || '기록 없음'}</p></div>)}
        </div>
      </section>
    </div>
  )
}
