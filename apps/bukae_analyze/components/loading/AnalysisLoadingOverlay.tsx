'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { LoadingLogoBlock } from '@/components/loading/LoadingLogoBlock'
import styles from './AnalysisLoadingOverlay.module.css'

type Props = {
  visible: boolean
  label?: string
  percent?: number | null
  stageLabel?: string | null
  visual?: 'loading' | 'logo'
  contentClassName?: string
  fadeDuration?: number
  messageFadeDuration?: number
}

export function AnalysisLoadingOverlay({
  visible,
  label = 'AI 분석중...',
  percent,
  stageLabel,
  visual = 'loading',
  contentClassName,
  fadeDuration = 0.18,
  messageFadeDuration = 0.16,
}: Props) {
  const progressLabel = typeof percent === 'number' ? `${percent}%` : null
  const messageKey = `${label}:${progressLabel ?? ''}:${stageLabel ?? ''}`

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          className="pointer-events-none absolute inset-0 z-50 flex flex-col items-center justify-center pb-[8vh]"
          initial={false}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: fadeDuration, ease: 'easeOut' }}
        >
          {/* 배경 딤 */}
          <div className="absolute inset-0 bg-black/5" />

          <div className={`relative z-10 flex shrink-0 flex-col items-center gap-4 sm:gap-6 ${contentClassName ?? ''}`}>
            {visual === 'logo' ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src="/logo.svg"
                alt="bukae"
                width={200}
                height={62}
                decoding="async"
                draggable={false}
                className={`${styles.logo} block h-auto`}
              />
            ) : (
              <LoadingLogoBlock size={200} />
            )}
            <AnimatePresence mode="wait">
              <motion.div
                key={messageKey}
                className="flex max-w-[520px] flex-col items-center gap-2 text-center sm:gap-3"
                initial={false}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: messageFadeDuration, ease: 'easeOut' }}
              >
                <p className={`${styles.label} text-white`}>
                  {progressLabel ? `${label} ${progressLabel}` : label}
                </p>
                {stageLabel ? (
                  <p className={`${styles.stageLabel} text-white/60`}>{stageLabel}</p>
                ) : null}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
