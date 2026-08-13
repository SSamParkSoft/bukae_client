'use client'

import Link from 'next/link'
import type { ReferenceAnalysisFailure, ReferenceAnalysisStatus } from '@/lib/types/domain/referenceIntelligence'

export function ReferenceMobileStatus({
  status,
  failure,
  isMobile,
  referenceAnalysisId,
}: {
  status: ReferenceAnalysisStatus
  failure: ReferenceAnalysisFailure | null
  isMobile: boolean
  referenceAnalysisId: string
}) {
  if (status === 'COMPLETED') {
    if (!isMobile) return null

    return (
      <div className="rounded-xl border border-highlight/30 bg-highlight/10 p-4 font-14-md text-white">
        <p>PC 웹에서 분석 결과를 확인해주세요</p>
        <Link
          href={`/reference?referenceAnalysisId=${encodeURIComponent(referenceAnalysisId)}`}
          className="mt-3 inline-flex rounded-lg border border-highlight/50 px-3 py-2 font-13-md text-highlight"
        >
          PC에서 결과 보기
        </Link>
      </div>
    )
  }

  if (status === 'FAILED' || status === 'EXPIRED') return <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 font-14-md text-red-100">분석을 완료하지 못했습니다{failure ? ` · ${failure.message}` : ''}</p>
  return <p role="status" className="rounded-xl border border-white/10 bg-white/[0.04] p-4 font-14-md text-white/75">분석 요청을 접수했어요. 상태를 확인하고 있습니다.</p>
}
