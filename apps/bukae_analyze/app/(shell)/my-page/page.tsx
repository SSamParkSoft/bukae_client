import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PageTitle } from '@/components/page/PageTitle'
import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { noIndexMetadata } from '@/lib/seo'
import { ProjectHistoryList } from '@/features/projectHistory/ui/ProjectHistoryList'

export const metadata: Metadata = {
  ...noIndexMetadata,
  title: '마이페이지',
}

export default function MyPage() {
  return (
    <div className="px-8 pt-10 pb-16 space-y-8">
      <PageTitle
        title="마이페이지"
        description="AI분석과 촬영가이드를 다시 볼 수 있어요."
      />
      <section className="space-y-4">
        <Suspense fallback={(
          <div className="relative min-h-[440px]">
            <AnalysisLoadingOverlay
              visible
              label="완료된 프로젝트를 불러오는 중입니다"
              stageLabel="잠시만 기다려 주세요."
            />
          </div>
        )}
        >
          <ProjectHistoryList />
        </Suspense>
      </section>
    </div>
  )
}
