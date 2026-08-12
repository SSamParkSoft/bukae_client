'use client'

import { useState } from 'react'
import { AdvancedGenerationPanel } from './AdvancedGenerationPanel'

const PLACEHOLDER_NOTICE = '다음 업데이트에서 제공됩니다'

export function BenchmarkResultActionPanel({
  projectId,
  benchmarkAnalysisId,
}: {
  projectId: string
  benchmarkAnalysisId: string
}) {
  const [notice, setNotice] = useState<string | null>(null)

  return (
    <aside aria-label="분석 결과 액션" className="w-full max-w-[260px] shrink-0">
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => setNotice(PLACEHOLDER_NOTICE)}
          className="w-full rounded-lg border border-white/15 bg-white/5 px-4 py-3 text-left text-sm text-white/80 transition-colors hover:border-white/35 hover:bg-white/10 hover:text-white"
        >
          다른 레퍼런스와 비교
        </button>
        <button
          type="button"
          onClick={() => setNotice(PLACEHOLDER_NOTICE)}
          className="w-full rounded-lg border border-white/15 bg-white/5 px-4 py-3 text-left text-sm text-white/80 transition-colors hover:border-white/35 hover:bg-white/10 hover:text-white"
        >
          이번 레퍼런스 프롬프트
        </button>
      </div>
      {notice ? (
        <p role="status" aria-live="polite" className="mt-3 text-sm text-white/70">
          {notice}
        </p>
      ) : null}
      <AdvancedGenerationPanel
        projectId={projectId}
        benchmarkAnalysisId={benchmarkAnalysisId}
      />
    </aside>
  )
}
