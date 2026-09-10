'use client'

import { PageState } from '@/components/layout/PageState'
import { LoadingLogoBlock } from './LoadingLogoBlock'

export function PageLoadingState({ label, stageLabel, size = 200 }: {
  label: string
  stageLabel?: string
  size?: number
}) {
  return (
    <PageState>
      <div role="status" className="flex flex-col items-center gap-4 text-center sm:gap-6">
        <LoadingLogoBlock size={size} />
        <div className="flex max-w-[520px] flex-col items-center gap-2 sm:gap-3">
          <p className="text-[16px] font-medium leading-[1.4] tracking-[-0.04em] text-white sm:text-[24px]">{label}</p>
          {stageLabel ? <p className="text-[12px] font-normal leading-5 tracking-[-0.04em] text-white/60 sm:text-[16px] sm:leading-6">{stageLabel}</p> : null}
        </div>
      </div>
    </PageState>
  )
}
