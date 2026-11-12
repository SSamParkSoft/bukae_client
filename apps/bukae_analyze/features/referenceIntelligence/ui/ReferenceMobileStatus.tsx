'use client'

import { referenceFailurePresentation } from '@/lib/errors/referenceFailure'
import type { ReferenceAnalysisFailure } from '@/lib/types/domain/referenceIntelligence'
import { useState } from 'react'
import Link from 'next/link'
import { PageErrorState } from '@/components/errors/PageErrorState'
import { KakaoShareButton } from '@/components/KakaoShareButton'
import { KAKAO_SHARE_ORIGIN, shareWithKakao } from '@/lib/services/kakaoShare'

export function ReferenceMobileStatus({ status, resultPath, analysisName, failureCode }: {
  failureCode?: ReferenceAnalysisFailure['code']
  status: string
  resultPath: string
  analysisName: '레퍼런스 분석' | '기획 인사이트'
}) {
  const [shareState, setShareState] = useState<'idle' | 'sharing' | 'opened' | 'failed'>('idle')
  const isFailed = status === 'FAILED' || status === 'EXPIRED'
  const title = status === 'COMPLETED'
    ? '분석이 완료됐어요'
    : isFailed
      ? '분석을 완료하지 못했어요'
      : status === 'LOAD_FAILED'
        ? '분석 상태를 확인하지 못했어요'
        : status === 'QUEUED'
          ? '분석 요청을 접수했어요'
          : '분석을 진행하고 있어요'

  const handleShare = async () => {
    if (shareState === 'sharing') return
    setShareState('sharing')
    try {
      await shareWithKakao(new URL(resultPath, KAKAO_SHARE_ORIGIN).toString(), {
        title: `Bukae(부캐) · ${analysisName}`,
        description: 'PC에서 결과를 확인하세요.',
        buttonTitle: '분석 결과 보기',
      })
      setShareState('opened')
    } catch {
      setShareState('failed')
    }
  }

  if (isFailed || status === 'LOAD_FAILED') {
    const presentation = status === 'LOAD_FAILED'
      ? { title: '결과를 가져오지 못했어요', description: '연결 상태를 확인한 뒤 다시 시도해 주세요.' }
      : referenceFailurePresentation(status === 'EXPIRED' ? 'EXPIRED' : failureCode ?? 'INTERNAL', analysisName === '기획 인사이트' ? 'ideation' : 'analysis')
    return <PageErrorState {...presentation} actions={[{ label: '목록으로', href: '/projects' }]} />
  }

  return (
    <section className="mx-auto w-full max-w-sm rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-7 text-center">
      <div role="status" aria-live="polite">
        <p className="font-13-md text-white/50">{analysisName}</p>
        <h1 className="mt-2 font-20-md text-white">{title}</h1>
        <p className="mt-4 font-14-rg leading-relaxed text-white/75">
          {isFailed || status === 'LOAD_FAILED' ? '자세한 상태는 PC 웹에서 확인해주세요.' : '자세한 결과는 PC 웹에서 확인해주세요.'}
        </p>
      </div>
      <p className="mt-2 font-13-rg leading-relaxed text-white/50">
        카카오톡에 링크를 보내두면<br />PC에서 이어서 볼 수 있어요.
      </p>
      <div className="mt-6">
        <KakaoShareButton onClick={handleShare} disabled={shareState === 'sharing'}>
          {shareState === 'sharing' ? '공유창 여는 중' : shareState === 'failed' ? '카카오톡 다시 열기' : '카카오톡으로 결과 링크 받기'}
        </KakaoShareButton>
      </div>
      {shareState === 'opened' ? <p role="status" className="mt-3 font-13-rg text-white/60">카카오톡에서 받을 대화를 선택해 보내주세요.</p> : null}
      {shareState === 'failed' ? <p role="alert" className="mt-3 font-13-rg text-red-200">공유창을 열지 못했어요. 잠시 후 다시 시도해주세요.</p> : null}
      <Link href="/" className="mt-3 inline-flex h-12 w-full items-center justify-center rounded-xl border border-white/15 font-14-sm text-white/75 transition-colors hover:bg-white/5 hover:text-white">
        홈으로
      </Link>
    </section>
  )
}
