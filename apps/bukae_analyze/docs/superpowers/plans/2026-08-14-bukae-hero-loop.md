# BUKAE Hero Loop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace static home hero copy with an endlessly looping BUKAE workflow wordmark.

**Architecture:** Keep all sequence data and timer control inside `AnalyzeHomeHeroCopy`, because no other route needs it. Use already-installed Framer Motion layout animation so only the active BUKAE letter expands while following letters shift naturally.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Tailwind CSS, Framer Motion 12, Vitest, Testing Library.

## Global Constraints

- Animate only home hero; preserve benchmark CTA and footer.
- Sequence: `BUKAE` → `BrowseUKAE` → `BUnderstandKAE` → `BUKnowledgeAE` → `BUKApplyE` → `BUKAExplain` → `BUKAE`.
- Expansion lasts 1.5 seconds, expanded state holds 1 second, then sequence continues forever.
- Supporting copy must match each active workflow word exactly.
- `prefers-reduced-motion` shows static `BUKAE` and first supporting copy.
- Use existing `framer-motion`; add no dependency and no backend/AI-server behavior.

---

### Task 1: Animate home hero wordmark

**Files:**
- Create: `apps/bukae_analyze/app/_components/AnalyzeHomeHeroCopy.test.ts`
- Modify: `apps/bukae_analyze/app/_components/AnalyzeHomeHeroCopy.tsx:1-18`

**Interfaces:**
- Consumes: `useReducedMotion`, `motion` from `framer-motion`.
- Produces: `AnalyzeHomeHeroCopy(): JSX.Element`, rendered by `apps/bukae_analyze/app/(shell)/page.tsx` without prop changes.

- [x] **Step 1: Write failing animation and reduced-motion tests**

```tsx
// @vitest-environment jsdom

import { createElement, type ReactNode } from 'react'
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ reducedMotion: false }))

vi.mock('framer-motion', () => ({
  motion: {
    span: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => createElement('span', props, children),
  },
  useReducedMotion: () => mocks.reducedMotion,
}))

import { AnalyzeHomeHeroCopy } from './AnalyzeHomeHeroCopy'

afterEach(() => {
  cleanup()
  mocks.reducedMotion = false
  vi.useRealTimers()
})

describe('AnalyzeHomeHeroCopy', () => {
  it('renders the initial BUKAE wordmark and Browse copy', () => {
    render(createElement(AnalyzeHomeHeroCopy))

    expect(screen.getByTestId('bukae-hero-wordmark').textContent).toBe('BUKAE')
    expect(screen.getByText('레퍼런스를 발견하는 첫 단계')).toBeTruthy()
  })

  it('expands each matching letter after the base hold', () => {
    vi.useFakeTimers()
    render(createElement(AnalyzeHomeHeroCopy))

    act(() => vi.advanceTimersByTime(1000))

    expect(screen.getByTestId('bukae-hero-wordmark').textContent).toBe('BrowseUKAE')
    expect(screen.getByText('레퍼런스를 발견하는 첫 단계')).toBeTruthy()
  })

  it('keeps the initial state when reduced motion is preferred', () => {
    mocks.reducedMotion = true
    render(createElement(AnalyzeHomeHeroCopy))

    expect(screen.getByTestId('bukae-hero-wordmark').textContent).toBe('BUKAE')
    expect(screen.getByText('레퍼런스를 발견하는 첫 단계')).toBeTruthy()
  })
})
```

- [x] **Step 2: Run test to verify it fails**

Run: `pnpm --filter bukae_analyze exec vitest run app/_components/AnalyzeHomeHeroCopy.test.ts`

Expected: FAIL because the test file and animated component behavior do not exist yet.

- [x] **Step 3: Replace static copy with minimal looping component**

```tsx
'use client'

import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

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

export function AnalyzeHomeHeroCopy() {
  const shouldReduceMotion = useReducedMotion()
  const [activeStageIndex, setActiveStageIndex] = useState<number | null>(null)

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

  const activeStage = activeStageIndex === null ? STAGES[0] : STAGES[activeStageIndex]

  return (
    <>
      <div className="flex flex-col items-center text-center">
        <p data-testid="bukae-hero-wordmark" className="font-light leading-none tracking-[-0.04em] text-white" style={{ fontSize: 'clamp(44px, 6.25vw, 120px)' }} aria-label={activeStage.word}>
          {LETTERS.map((letter, index) => (
            <motion.span key={letter} layout transition={{ duration: shouldReduceMotion ? 0 : 1.5, ease: 'easeInOut' }}>
              {activeStageIndex === index ? STAGES[index].word : letter}
            </motion.span>
          ))}
        </p>
      </div>
      <p className="font-32-sm text-center text-white/80">{activeStage.copy}</p>
    </>
  )
}
```

- [x] **Step 4: Run focused tests and typecheck**

Run: `pnpm --filter bukae_analyze exec vitest run app/_components/AnalyzeHomeHeroCopy.test.ts && pnpm --filter bukae_analyze typecheck`

Expected: both commands exit `0`.

- [x] **Step 5: Commit focused change**

```bash
git add apps/bukae_analyze/app/_components/AnalyzeHomeHeroCopy.tsx apps/bukae_analyze/app/_components/AnalyzeHomeHeroCopy.test.ts
git commit -m "[analyze] feat: BUKAE 히어로 루프 추가"
```
