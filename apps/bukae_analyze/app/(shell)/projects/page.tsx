import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PageLoadingState } from '@/components/loading/PageLoadingState'
import { noIndexMetadata } from '@/lib/seo'
import { ProjectHistoryList } from '@/features/projectHistory/ui/ProjectHistoryList'

export const metadata: Metadata = {
  ...noIndexMetadata,
  title: '내 프로젝트',
}

export default function ProjectsPage() {
  return (
    <div className="flex min-h-full flex-col">
      <div className="w-full min-h-dvh flex-1 space-y-8 px-5 pb-8 pt-10 sm:px-16">
        <Suspense fallback={(
          <PageLoadingState
            label="분석 기록을 불러오는 중입니다"
            stageLabel="잠시만 기다려 주세요."
          />
        )}>
          <ProjectHistoryList />
        </Suspense>
      </div>
    </div>
  )
}
