'use client'

import { useRouter } from 'next/navigation'
import { FileWarning, RefreshCw } from 'lucide-react'
import { PageErrorState } from '@/components/errors/PageErrorState'
import { PageState } from '@/components/layout/PageState'
import type { ResolvedAppError } from '@/lib/errors/appError'
import type { AnalysisResourceErrorType } from '@/lib/utils/analysisResource'

type Props = {
  errorType: AnalysisResourceErrorType | null
  errorMessage: string | null
  appError: ResolvedAppError | null
}

function getAnalysisErrorActions(
  errorType: AnalysisResourceErrorType | null,
  appError: ResolvedAppError | null,
  refresh: () => void
) {
  if (appError?.kind === 'auth_expired') return [{ label: '다시 로그인', href: '/login?notice=session-expired' }]
  const canRetry = appError?.kind === 'network_error' || appError?.kind === 'server_error' || (appError?.status != null && (appError.status === 408 || appError.status === 429 || (appError.status >= 500 && appError.status <= 599)))
  return [
    ...(canRetry ? [{ label: '다시 시도', onClick: refresh }] : []),
    { label: '목록으로', href: '/projects', variant: 'secondary' as const },
  ]
}

function getErrorTitle(errorType: AnalysisResourceErrorType | null): string {
  if (errorType === 'missing_result') return '결과를 표시하지 못했어요'
  return '작업을 완료하지 못했어요'
}

function getErrorDescription(
  errorType: AnalysisResourceErrorType | null,
  errorMessage: string | null
): string {
  if (errorMessage) return errorMessage
  if (errorType === 'missing_result') {
    return '분석은 완료되었지만 화면에 표시할 결과가 없습니다. 목록에서 작업 상태를 확인해 주세요.'
  }
  return '분석 상태를 확인하는 중 문제가 발생했습니다. 목록에서 작업 상태를 확인해 주세요.'
}

export function AnalysisErrorView({ errorType, errorMessage, appError }: Props) {
  const router = useRouter()
  const icon = errorType === 'missing_result' ? FileWarning : RefreshCw
  const title = appError?.title ?? getErrorTitle(errorType)
  const description = appError?.message ?? getErrorDescription(errorType, errorMessage)

  return (
    <PageState>
      <PageErrorState
        title={title}
        description={description}
        icon={icon}
        actions={getAnalysisErrorActions(errorType, appError, () => router.refresh())}
      />
    </PageState>
  )
}
