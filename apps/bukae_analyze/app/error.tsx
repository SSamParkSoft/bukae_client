'use client'

import { PageErrorState } from '@/components/errors/PageErrorState'

export default function RootError({
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  return (
    <main className="flex min-h-dvh min-w-0 flex-col">
      <PageErrorState
        title="화면을 불러오지 못했어요"
        description="일시적인 문제가 발생했어요. 다시 시도하거나 홈으로 이동해 주세요."
        actions={[
          { label: '새로고침', onClick: retry },
          { label: '홈으로', href: '/', variant: 'secondary' },
        ]}
      />
    </main>
  )
}
