import { PageErrorState } from '@/components/errors/PageErrorState'

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col bg-[#17171b]">
      <PageErrorState
        icon="search"
        title="페이지를 찾을 수 없어요"
        description="주소가 올바른지 확인하거나 홈으로 이동해 주세요."
        actions={[{ label: '홈으로', href: '/' }]}
      />
    </main>
  )
}
