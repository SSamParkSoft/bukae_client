'use client'

import { PageErrorState } from '@/components/errors/PageErrorState'
import { PageState } from '@/components/layout/PageState'

export default function ShellError({
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  return (
    <PageState>
      <PageErrorState
        title="작업 화면을 불러오지 못했어요"
        description="현재 화면을 표시하지 못했어요. 다시 시도하거나 홈으로 이동해 주세요."
        actions={[
          { label: '새로고침', onClick: retry },
          { label: '홈으로', href: '/', variant: 'secondary' },
        ]}
      />
    </PageState>
  )
}
