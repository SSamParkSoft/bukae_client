import { AnalyzeHomeHeroCopy } from '@/app/_components/AnalyzeHomeHeroCopy'
import { AnalyzeHomeBenchmarkSubmission } from '@/app/_components/AnalyzeHomeBenchmarkSubmission'
import { AnalyzeHomeStorageReset } from '@/app/_components/AnalyzeHomeStorageReset'
import { HomeFooter } from '@/app/_components/HomeFooter'
import { SeoStructuredData } from '@/app/_components/SeoStructuredData'
import { HomeEntrance } from '@/app/_components/HomeEntrance'

export default function AnalyzeHomePage() {
  return (
    <HomeEntrance>
      <SeoStructuredData />
      <AnalyzeHomeStorageReset />
      <div
        className="flex min-h-dvh flex-1 flex-col items-center"
        style={{ paddingTop: 'calc(clamp(80px, 6.67vw, 128px) - 30px)', gap: 'clamp(32px, 2.5vw, 48px)' }}
      >
        <div className="flex flex-col items-center gap-5 sm:gap-6">
          <AnalyzeHomeHeroCopy />
          <p data-home-enter className="whitespace-nowrap px-4 text-center text-[clamp(12px,3.6vw,16px)] font-medium leading-relaxed tracking-tight text-white/80 sm:px-6 sm:text-[22px]">
            좋은 레퍼런스를 모아, 다음 기획을 만드세요.
          </p>
        </div>
        <AnalyzeHomeBenchmarkSubmission />
      </div>
      <HomeFooter />
    </HomeEntrance>
  )
}
