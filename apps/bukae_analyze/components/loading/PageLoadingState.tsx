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
          <p className="font-16-md text-white sm:font-24-md">{label}</p>
          {stageLabel ? <p className="font-12-rg leading-5 text-white/60 sm:font-16-rg sm:leading-6">{stageLabel}</p> : null}
        </div>
      </div>
    </PageState>
  )
}
