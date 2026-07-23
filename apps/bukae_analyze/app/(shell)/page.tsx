import { AnalyzeHomeHeroCopy } from '@/app/_components/AnalyzeHomeHeroCopy'
import { AnalyzeHomeBenchmarkSubmission } from '@/app/_components/AnalyzeHomeBenchmarkSubmission'
import { AnalyzeHomeStorageReset } from '@/app/_components/AnalyzeHomeStorageReset'
import { AnalyzeHomeNoticePopup } from '@/app/_components/AnalyzeHomeNoticePopup'
import { HomeFooter } from '@/app/_components/HomeFooter'
import { SeoStructuredData } from '@/app/_components/SeoStructuredData'

export default function AnalyzeHomePage() {
  return (
    <div className="flex flex-1 flex-col">
      <SeoStructuredData />
      <AnalyzeHomeStorageReset />
      <AnalyzeHomeNoticePopup />
      <div
        className="flex min-h-dvh flex-1 flex-col items-center"
        style={{ paddingTop: 'clamp(80px, 6.67vw, 128px)', gap: 'clamp(32px, 2.5vw, 48px)' }}
      >
        <AnalyzeHomeHeroCopy />
        <AnalyzeHomeBenchmarkSubmission />
      </div>
      <HomeFooter />
    </div>
  )
}
