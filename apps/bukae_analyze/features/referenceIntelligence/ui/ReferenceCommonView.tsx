'use client'

import type { CommonReferenceResultDto } from '@/lib/types/api/referenceIntelligence'

export function ReferenceCommonView({ result }: { result: CommonReferenceResultDto }) {
  return (
    <div className="space-y-5">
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
