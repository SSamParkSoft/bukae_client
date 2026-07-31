import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PageTitle } from '@/components/page/PageTitle'
import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { noIndexMetadata } from '@/lib/seo'
import { ProjectHistoryList } from '@/features/projectHistory/ui/ProjectHistoryList'
import { HomeFooter } from '@/app/_components/HomeFooter'

export const metadata: Metadata = {
  ...noIndexMetadata,
  title: '내 프로젝트',
}

export default function ProjectsPage() {
  return (
    <div className="flex min-h-full flex-col">
      <div className="mx-auto w-full max-w-[1296px] min-h-dvh flex-1 space-y-8 px-8 pb-8 pt-10">
        <PageTitle
          title="내 프로젝트"
          description="프로젝트 결과와 레퍼런스 분석 기록을 다시 확인하세요."
        />
        <Suspense fallback={(
          <div className="relative min-h-[440px]">
            <AnalysisLoadingOverlay
              visible
              contentClassName="translate-y-[6vh]"
              label="분석 기록을 불러오는 중입니다"
              stageLabel="잠시만 기다려 주세요."
            />
          </div>
        )}>
          <ProjectHistoryList />
        </Suspense>
      </div>
      <HomeFooter />
    </div>
  )
}
