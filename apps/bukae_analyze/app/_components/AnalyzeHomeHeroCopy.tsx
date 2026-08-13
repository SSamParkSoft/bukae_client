'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'

const EXPAND_AND_HOLD_MS = 2500
const BASE_HOLD_MS = 1000

const STAGES = [
  { label: 'Browse', suffixByIndex: { 0: 'rowse' }, copy: '레퍼런스를 발견하고', durationMs: EXPAND_AND_HOLD_MS },
  { label: 'Understand', suffixByIndex: { 1: 'nderstand' }, copy: '흐름과 의도를 이해하고', durationMs: EXPAND_AND_HOLD_MS },
  { label: 'Key', suffixByIndex: { 2: 'ey' }, copy: '핵심 포인트를 짚고', durationMs: EXPAND_AND_HOLD_MS },
  { label: 'Adapt', suffixByIndex: { 3: 'dapt' }, copy: '내 방식으로 변주하고', durationMs: EXPAND_AND_HOLD_MS },
  { label: 'Evolve', suffixByIndex: { 4: 'volve' }, copy: '더 나은 제작 방식으로 발전하세요', durationMs: EXPAND_AND_HOLD_MS },
] as const

const LETTERS = ['B', 'U', 'K', 'A', 'E'] as const
const wordTransition = { duration: 1.5, ease: [0.22, 1, 0.36, 1] as const }

export function AnalyzeHomeHeroCopy() {
  const shouldReduceMotion = useReducedMotion()
  const [activeStageIndex, setActiveStageIndex] = useState<number | null>(null)
  const displayStageIndex = shouldReduceMotion ? null : activeStageIndex
  const activeStage = displayStageIndex === null ? STAGES[0] : STAGES[displayStageIndex]

  useEffect(() => {
    if (shouldReduceMotion) return

    let timeoutId: ReturnType<typeof setTimeout>
    let nextStageIndex = 0

    const showNextStage = () => {
      setActiveStageIndex(nextStageIndex)
      timeoutId = setTimeout(() => {
        nextStageIndex += 1

        if (nextStageIndex === STAGES.length) {
          setActiveStageIndex(null)
          nextStageIndex = 0
          timeoutId = setTimeout(showNextStage, BASE_HOLD_MS)
          return
        }

        showNextStage()
      }, STAGES[nextStageIndex].durationMs ?? EXPAND_AND_HOLD_MS)
    }

    timeoutId = setTimeout(showNextStage, BASE_HOLD_MS)
    return () => clearTimeout(timeoutId)
  }, [shouldReduceMotion])

  return (
    <>
      <div className="flex flex-col items-center text-center">
        <p data-testid="bukae-hero-wordmark" aria-label={activeStage.label} className="font-medium leading-none tracking-[-0.04em] text-white" style={{ fontSize: 'clamp(44px, 6.25vw, 120px)' }}>
          {LETTERS.map((letter, index) => (
            <motion.span
              key={letter}
              layout
              transition={shouldReduceMotion ? { duration: 0 } : wordTransition}
              className={`inline-block whitespace-nowrap ${displayStageIndex === index ? `text-highlight ${index === 0 ? 'mr-[0.16em]' : index === LETTERS.length - 1 ? 'ml-[0.16em]' : 'mx-[0.16em]'}` : ''}`}
            >
              {letter}
              <AnimatePresence initial={false}>
                {displayStageIndex !== null && activeStage.suffixByIndex[index as keyof typeof activeStage.suffixByIndex] ? (
                  <motion.span
                    key={`${letter}-suffix`}
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: 'auto' }}
                    exit={{ opacity: 0, width: 0 }}
                    transition={shouldReduceMotion ? { duration: 0 } : wordTransition}
                    className="inline-block overflow-hidden align-bottom"
                  >
                    {activeStage.suffixByIndex[index as keyof typeof activeStage.suffixByIndex]}
                  </motion.span>
                ) : null}
              </AnimatePresence>
            </motion.span>
          ))}
        </p>
      </div>
      <div className="flex flex-col items-center">
        <p className="font-32-sm text-center text-white/80">{activeStage.copy}</p>
        <span aria-hidden className="relative mt-5 h-px w-28 overflow-hidden bg-white/15">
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
      </div>
    </>
  )
}
