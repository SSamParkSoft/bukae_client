'use client'

import { MessageSquareText } from 'lucide-react'

interface FeedbackFormButtonProps {
  label: string
  href?: string | null
  title?: string
  disabledTitle?: string
}

const feedbackFormButtonClassName = 'inline-flex h-11 items-center gap-2 rounded-full bg-highlight px-4 font-14-sm text-brand shadow-[var(--shadow-feedback-button)] transition-all hover:scale-[1.02] hover:bg-white hover:shadow-[var(--shadow-feedback-button-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight'

export function FeedbackFormButton({
  label,
  href,
  title,
  disabledTitle = '피드백 폼 준비 중',
}: FeedbackFormButtonProps) {
  if (!href) {
    return (
      <button
        type="button"
        className={`${feedbackFormButtonClassName} cursor-not-allowed opacity-50`}
        disabled
        title={disabledTitle}
      >
        <MessageSquareText size={18} strokeWidth={2} aria-hidden="true" />
        <span>{label}</span>
      </button>
    )
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={feedbackFormButtonClassName}
      title={title ?? label}
    >
      <MessageSquareText size={18} strokeWidth={2} aria-hidden="true" />
      <span>{label}</span>
    </a>
  )
}
