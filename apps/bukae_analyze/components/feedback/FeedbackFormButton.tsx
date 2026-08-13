'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { useState, type FocusEvent } from 'react'
import { MessageSquareText } from 'lucide-react'

interface FeedbackFormButtonProps {
  label: string
  href?: string | null
  title?: string
  disabledTitle?: string
}

const feedbackFormButtonClassName = 'inline-flex size-11 items-center justify-center rounded-full bg-highlight text-brand shadow-[var(--shadow-feedback-button)] transition-all hover:scale-[1.02] hover:bg-white hover:shadow-[var(--shadow-feedback-button-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight'

export function FeedbackFormButton({
  label,
  href,
  title,
  disabledTitle = '피드백 폼 준비 중',
}: FeedbackFormButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    const nextFocusedElement = event.relatedTarget
    if (nextFocusedElement instanceof Node && event.currentTarget.contains(nextFocusedElement)) return
    setIsOpen(false)
  }

  if (!href) {
    return (
      <button
        type="button"
        className={`${feedbackFormButtonClassName} cursor-not-allowed opacity-50`}
        disabled
        aria-label={label}
      >
        <MessageSquareText size={18} strokeWidth={2} aria-hidden="true" />
        <span>{label}</span>
      </button>
    )
  }

  return <div className="relative" onMouseEnter={() => setIsOpen(true)} onMouseLeave={() => setIsOpen(false)} onFocus={() => setIsOpen(true)} onBlur={handleBlur}>
    <a href={href} target="_blank" rel="noopener noreferrer" className={feedbackFormButtonClassName} aria-label={title ?? label} aria-expanded={isOpen} aria-haspopup="dialog">
      <MessageSquareText size={18} strokeWidth={2} aria-hidden="true" />
    </a>
    <AnimatePresence>
      {isOpen ? <motion.div initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.98 }} transition={{ duration: 0.16, ease: 'easeOut' }} role="dialog" className="absolute bottom-[calc(100%+10px)] right-0 z-50 w-[280px] rounded-xl border border-white/10 bg-brand/95 p-4 shadow-[0_16px_48px_rgba(0,0,0,0.45)] backdrop-glass-soft">
        <p className="font-16-md text-white">의견을 들려주세요.</p><p className="mt-2 font-14-rg text-white/65">더 나은 서비스를 위해 피드백을 남겨주세요.</p><span className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-xl bg-highlight px-4 font-14-sm text-brand">피드백 폼 열기</span>
      </motion.div> : null}
    </AnimatePresence>
  </div>
}
