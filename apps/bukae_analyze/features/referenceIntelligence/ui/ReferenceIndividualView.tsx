'use client'

import type { IndividualReferenceResultDto } from '@/lib/types/api/referenceIntelligence'
import { ReferenceEmbed, ReferenceTimecode } from './ReferenceEmbed'

export function ReferenceIndividualView({ result }: { result: IndividualReferenceResultDto }) {
  return (
    <div className="space-y-8">
      <ReferenceEmbed result={result} />
      <section aria-labelledby="reference-summary-title" className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
        <h2 id="reference-summary-title" className="font-18-bd text-white">핵심 요약</h2>
        <ol className="mt-4 space-y-2 font-14-rg leading-relaxed text-white/80">
          {result.summary3Lines.map((line, index) => <li key={`${index}-${line}`}><span className="mr-2 text-highlight">{index + 1}.</span>{line}</li>)}
        </ol>
      </section>
      <section aria-labelledby="reference-timeline-title" className="space-y-3">
        <h2 id="reference-timeline-title" className="font-18-bd text-white">전체 흐름</h2>
        {result.timeline.map((moment) => (
          <article key={moment.momentId} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-15-md text-white">{moment.summary}</h3>
              <ReferenceTimecode startTimeSec={moment.startTimeSec} endTimeSec={moment.endTimeSec} />
            </div>
            <p className="mt-2 font-13-rg text-white/60">{moment.role}</p>
          </article>
        ))}
      </section>
      <section aria-labelledby="reference-framework-title" className="space-y-4">
        <h2 id="reference-framework-title" className="font-18-bd text-white">영상 프레임워크</h2>
        {result.frameworkSteps.map((step) => (
          <article key={step.stepId} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-16-bd text-white">{step.title}</h3>
                <p className="mt-1 font-13-md text-highlight">{step.primaryRole}</p>
                {step.secondaryRoles.length > 0 && <p className="mt-1 font-12-rg text-white/50">{step.secondaryRoles.join(' · ')}</p>}
              </div>
              <p className="max-w-xl font-14-rg leading-relaxed text-white/75">{step.summary}</p>
            </div>
            {step.importantMoments.length > 0 && (
              <div className="mt-5 space-y-3 border-t border-white/10 pt-4">
                {step.importantMoments.map((moment) => (
                  <div key={`${step.stepId}-${moment.momentId}`} className="rounded-xl bg-black/20 p-3">
                    <ReferenceTimecode startTimeSec={moment.startTimeSec} endTimeSec={moment.endTimeSec} />
                    {moment.quote?.text && <p className="mt-2 font-13-md text-white">“{moment.quote.text}”</p>}
                    <p className="mt-1 font-13-rg text-white/65">{moment.meaning}</p>
                  </div>
                ))}
              </div>
            )}
            {step.metricExplanations.length > 0 && (
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {step.metricExplanations.map((metric, index) => <li key={`${metric.unit}-${index}`} className="rounded-lg bg-highlight/10 p-3 font-13-rg text-white/80"><strong>{metric.value}{metric.unit}</strong> · {metric.meaning}</li>)}
              </ul>
            )}
          </article>
        ))}
      </section>
      <section aria-labelledby="reference-style-title" className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
        <h2 id="reference-style-title" className="font-18-bd text-white">스타일</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {Object.entries(result.style).map(([key, values]) => <div key={key}><h3 className="font-13-md text-highlight">{key}</h3><p className="mt-1 font-13-rg text-white/70">{values.join(' · ') || '기록 없음'}</p></div>)}
        </div>
      </section>
    </div>
  )
}
