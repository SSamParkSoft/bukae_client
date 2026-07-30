'use client'

import type { ReferenceAnalysisStatus } from '@/lib/types/api/referenceIntelligence'

export function ReferenceMobileStatus({ status, failure }: { status: ReferenceAnalysisStatus; failure: string | null }) {
  if (status === 'COMPLETED') return <p className="rounded-xl border border-highlight/30 bg-highlight/10 p-4 font-14-md text-white">PC 웹에서 분석 결과를 확인해주세요</p>
  if (status === 'FAILED' || status === 'EXPIRED') return <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 font-14-md text-red-100">분석을 완료하지 못했습니다{failure ? ` · ${failure}` : ''}</p>
  return <p role="status" className="rounded-xl border border-white/10 bg-white/[0.04] p-4 font-14-md text-white/75">분석 요청을 접수했어요. 상태를 확인하고 있습니다.</p>
}
