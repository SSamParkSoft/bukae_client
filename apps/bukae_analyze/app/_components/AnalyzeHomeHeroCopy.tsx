'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import Image from 'next/image'

const EXPAND_AND_HOLD_MS = 2500
const BASE_HOLD_MS = 1000
const COLLAPSE_MS = 280

const STAGES = [
  { label: 'Browse', suffixByIndex: { 0: 'rowse' }, copy: '레퍼런스를 발견하고', durationMs: EXPAND_AND_HOLD_MS },
  { label: 'Understand', suffixByIndex: { 1: 'nderstand' }, copy: '흐름과 의도를 이해하고', durationMs: EXPAND_AND_HOLD_MS },
  { label: 'Key', suffixByIndex: { 2: 'ey' }, copy: '핵심 포인트를 짚고', durationMs: EXPAND_AND_HOLD_MS },
  { label: 'Adapt', suffixByIndex: { 3: 'dapt' }, copy: '내 방식으로 변주하고', durationMs: EXPAND_AND_HOLD_MS },
  { label: 'Evolve', suffixByIndex: { 4: 'volve' }, copy: '더 나은 제작 방식으로 발전하세요', durationMs: EXPAND_AND_HOLD_MS },
] as const

const LETTERS = ['B', 'U', 'K', 'A', 'E'] as const
const wordTransition = { duration: 1.5, ease: [0.22, 1, 0.36, 1] as const }
const collapseTransition = { duration: COLLAPSE_MS / 1000, ease: [0.22, 1, 0.36, 1] as const }

export function AnalyzeHomeHeroCopy() {
  const shouldReduceMotion = useReducedMotion()
  const [activeStageIndex, setActiveStageIndex] = useState<number | null>(null)
  const displayStageIndex = shouldReduceMotion ? null : activeStageIndex
  const activeStage = displayStageIndex === null ? STAGES[0] : STAGES[displayStageIndex]

  useEffect(() => {
    if (shouldReduceMotion) return

    let timeoutId: ReturnType<typeof setTimeout>
    const showStage = (stageIndex: number) => {
      setActiveStageIndex(stageIndex)
      timeoutId = setTimeout(() => {
        setActiveStageIndex(null)
        const nextStageIndex = stageIndex + 1

        if (nextStageIndex === STAGES.length) {
          timeoutId = setTimeout(() => {
            timeoutId = setTimeout(() => showStage(0), BASE_HOLD_MS)
          }, COLLAPSE_MS)
          return
        }

        timeoutId = setTimeout(() => {
          timeoutId = setTimeout(() => showStage(nextStageIndex), BASE_HOLD_MS)
        }, COLLAPSE_MS)
      }, STAGES[stageIndex].durationMs ?? EXPAND_AND_HOLD_MS)
    }

    timeoutId = setTimeout(() => showStage(0), BASE_HOLD_MS)
    return () => clearTimeout(timeoutId)
  }, [shouldReduceMotion])

  return (
    <>
      <div className="flex flex-col items-center text-center">
        <div className="flex items-center gap-[0.14em]">
          <Image src="/bukae_favicon_light.svg" alt="" aria-hidden width={48} height={48} className="h-[clamp(62px,8.3vw,160px)] w-auto shrink-0" />
          <p data-testid="bukae-hero-wordmark" aria-label={activeStage.label} className="font-light leading-none tracking-[-0.04em] text-white" style={{ fontSize: 'clamp(44px, 6.25vw, 120px)' }}>
          {LETTERS.map((letter, index) => (
            <motion.span
              key={letter}
              layout
              transition={shouldReduceMotion ? { duration: 0 } : wordTransition}
              className={`inline-block whitespace-nowrap ${displayStageIndex === index ? `font-semibold text-highlight ${index === 0 ? 'mr-[0.16em]' : index === LETTERS.length - 1 ? 'ml-[0.16em]' : 'mx-[0.16em]'}` : ''}`}
            >
              {displayStageIndex === index ? letter : letter.toLowerCase()}
              <AnimatePresence initial={false}>
                {displayStageIndex !== null && activeStage.suffixByIndex[index as keyof typeof activeStage.suffixByIndex] ? (
                  <motion.span
                    key={`${letter}-suffix`}
                    initial={{ gridTemplateColumns: '0fr', opacity: 0 }}
                    animate={{ gridTemplateColumns: '1fr', opacity: 1 }}
                    exit={{ gridTemplateColumns: '0fr', opacity: 0 }}
                    transition={shouldReduceMotion ? { duration: 0 } : displayStageIndex === index ? wordTransition : collapseTransition}
                    className="inline-grid align-bottom"
                  >
                    <span className="min-w-0 overflow-hidden">
                      {activeStage.suffixByIndex[index as keyof typeof activeStage.suffixByIndex]}
                    </span>
                  </motion.span>
                ) : null}
              </AnimatePresence>
            </motion.span>
          ))}
          </p>
        </div>
      </div>
      <div className="flex flex-col items-center">
        <span aria-hidden className={`relative h-px w-28 overflow-hidden bg-white/15 ${displayStageIndex !== null ? 'mb-5' : ''}`}>
          <motion.span
            data-testid="bukae-hero-progress"
            className="absolute inset-y-0 bg-highlight shadow-[0_0_10px_rgba(174,255,250,0.55)]"
            animate={{
              left: `${(displayStageIndex ?? 0) * 20}%`,
              width: displayStageIndex === null ? '0%' : '20%',
              opacity: displayStageIndex === null ? 0 : 0.9,
            }}
            transition={shouldReduceMotion ? { duration: 0 } : wordTransition}
          />
        </span>
        {displayStageIndex !== null ? <p className="font-32-sm text-center text-white/80">{activeStage.copy}</p> : null}
      </div>
    </>
  )
}
