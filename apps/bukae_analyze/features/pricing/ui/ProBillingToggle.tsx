'use client'

import { useRef } from 'react'

export type BillingPeriod = 'sixMonth' | 'monthly'

interface ProBillingToggleProps {
  value: BillingPeriod
  onChange: (nextValue: BillingPeriod) => void
}

const options: Array<{ value: BillingPeriod; label: string }> = [
  { value: 'sixMonth', label: '반년 구독 (-50%)' },
  { value: 'monthly', label: '매월' },
]

export function ProBillingToggle({ value, onChange }: ProBillingToggleProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([])

  const selectByKeyboard = (current: BillingPeriod, key: string) => {
    const currentIndex = options.findIndex((option) => option.value === current)
    const isNext = key === 'ArrowRight' || key === 'ArrowDown'
    const isPrevious = key === 'ArrowLeft' || key === 'ArrowUp'
    if (!isNext && !isPrevious) return

    const nextIndex = isNext
      ? (currentIndex + 1) % options.length
      : (currentIndex - 1 + options.length) % options.length
    onChange(options[nextIndex].value)
    inputRefs.current[nextIndex]?.focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label="Pro 결제 기간"
      className="inline-flex rounded-full border border-white/10 bg-white/[0.08] p-1"
    >
      {options.map((option, index) => (
        <label
          key={option.value}
          className={`cursor-pointer rounded-full px-4 py-2 font-13-md transition-colors focus-within:ring-2 focus-within:ring-highlight/50 ${
            value === option.value
              ? 'bg-highlight text-brand shadow-[var(--shadow-feedback-button)]'
              : 'text-white/60 hover:text-white'
          }`}
        >
          <input
            ref={(input) => {
              inputRefs.current[index] = input
            }}
            type="radio"
            name="pro-billing-period"
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight' || event.key === 'ArrowDown'
                || event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
                event.preventDefault()
                selectByKeyboard(option.value, event.key)
              }
            }}
            className="sr-only"
          />
          {option.label}
        </label>
      ))}
    </div>
  )
}
