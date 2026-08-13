'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'

const STAGES = [
  { letterIndex: 0, word: 'Browse', copy: '레퍼런스를 발견하는 첫 단계' },
  { letterIndex: 1, word: 'Understand', copy: '레퍼런스의 흐름과 의도를 이해하는 단계' },
  { letterIndex: 2, word: 'Knowledge', copy: '비교 분석으로 제작 인사이트를 쌓는 단계' },
  { letterIndex: 3, word: 'Apply', copy: '내 영상에 바로 적용하는 단계' },
  { letterIndex: 4, word: 'Explain', copy: '제작 방식을 분석 리포트로 설명하는 단계' },
] as const

const LETTERS = ['B', 'U', 'K', 'A', 'E'] as const
const EXPAND_AND_HOLD_MS = 2500
const BASE_HOLD_MS = 1000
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
      }, EXPAND_AND_HOLD_MS)
    }

    timeoutId = setTimeout(showNextStage, BASE_HOLD_MS)
    return () => clearTimeout(timeoutId)
  }, [shouldReduceMotion])

  return (
    <>
      <div className="flex flex-col items-center text-center">
        <p data-testid="bukae-hero-wordmark" aria-label={activeStage.word} className="font-medium leading-none tracking-[-0.04em] text-white" style={{ fontSize: 'clamp(44px, 6.25vw, 120px)' }}>
          {LETTERS.map((letter, index) => (
            <motion.span key={letter} layout transition={shouldReduceMotion ? { duration: 0 } : wordTransition} className="inline-block whitespace-nowrap">
              {letter}
              <AnimatePresence initial={false}>
                {displayStageIndex === index ? (
                  <motion.span
                    key={`${letter}-suffix`}
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: 'auto' }}
                    exit={{ opacity: 0, width: 0 }}
                    transition={shouldReduceMotion ? { duration: 0 } : wordTransition}
                    className="inline-block overflow-hidden align-bottom"
                  >
                    {STAGES[index].word.slice(1)}
                  </motion.span>
                ) : null}
              </AnimatePresence>
            </motion.span>
          ))}
        </p>
      </div>
      <p className="font-32-sm text-center text-white/80">{activeStage.copy}</p>
    </>
  )
}
