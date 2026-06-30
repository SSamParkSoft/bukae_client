import type { Metadata } from 'next'
import { PageTitle } from '@/components/page/PageTitle'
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
        description="완료된 프로젝트를 다시 열람하고 PDF로 저장할 수 있어요."
      />
      <section className="space-y-4">
        <div>
          <h2 className="font-22-md text-white">완료된 프로젝트</h2>
          <p className="mt-1 font-14-md text-white/50">
            진행중이거나 실패한 프로젝트는 표시하지 않습니다.
          </p>
        </div>
        <ProjectHistoryList />
      </section>
    </div>
  )
}
