'use client'

import { FeedbackFormButton } from '@/components/feedback/FeedbackFormButton'
import type { CurrentUser } from '@/lib/services/auth'
import { useFeedbackUrl } from '@/lib/hooks/useFeedbackUrl'

interface FeedbackButtonProps {
  user: CurrentUser | null
}

export function FeedbackButton({ user }: FeedbackButtonProps) {
  const feedbackUrl = useFeedbackUrl({ user })

  return (
    <FeedbackFormButton
      href={feedbackUrl}
      label="피드백 남기기"
      title="피드백 남기기"
    />
  )
}
