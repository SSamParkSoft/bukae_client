'use client'

import { motion } from 'framer-motion'
import { PageState } from '@/components/layout/PageState'
import { LoadingLogoBlock } from './LoadingLogoBlock'

export function PageLoadingState({ label, stageLabel, size = 200 }: {
  label: string
  stageLabel?: string
  size?: number
}) {
  return (
    <PageState>
      <motion.div role="status" className="flex flex-col items-center gap-6 text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
        <LoadingLogoBlock size={size} />
        <div className="flex max-w-[520px] flex-col items-center gap-3">
          <p className="font-24-md text-white">{label}</p>
          {stageLabel ? <p className="font-16-rg leading-6 text-white/60">{stageLabel}</p> : null}
        </div>
      </motion.div>
    </PageState>
  )
}
