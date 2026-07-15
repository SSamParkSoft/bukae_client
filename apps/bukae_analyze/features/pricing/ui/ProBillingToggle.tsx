'use client'

import { useRef } from 'react'

export type BillingPeriod = 'sixMonth' | 'monthly'

interface ProBillingToggleProps {
  value: BillingPeriod
  onChange: (nextValue: BillingPeriod) => void
}

const options: Array<{ value: BillingPeriod; label: string; discountLabel?: string }> = [
  { value: 'sixMonth', label: '반년 구독', discountLabel: '50% 할인' },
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
          className={`cursor-pointer rounded-full px-4 py-2 font-13-md transition-colors focus-within:ring-2 focus-within:ring-white/40 ${
            value === option.value
              ? 'bg-white/30 font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_0_24px_rgba(255,255,255,0.08)] ring-[0.5px] ring-inset ring-white/10 hover:bg-white/35'
              : 'text-white/60 hover:bg-white/10 hover:text-white'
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
          {option.discountLabel ? (
            <span
              className={`ml-1 rounded-full px-1.5 py-0.5 text-[10px] leading-none transition-colors ${
                value === option.value
                  ? 'bg-highlight text-brand'
                  : 'bg-white/10 text-white/45'
              }`}
            >
              {option.discountLabel}
            </span>
          ) : null}
        </label>
      ))}
    </div>
  )
}
