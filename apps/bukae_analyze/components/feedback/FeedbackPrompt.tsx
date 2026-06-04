'use client'

import { useState, useSyncExternalStore } from 'react'
import { dismissFeedbackPrompt, hasDismissedFeedbackPrompt } from '@/lib/storage/feedbackPromptStorage'
import { useFeedbackUrl } from '@/lib/hooks/useFeedbackUrl'
import {
  FeedbackPromptBanner,
  type FeedbackPromptContent,
} from './FeedbackPromptBanner'

interface FeedbackPromptProps {
  projectId: string
  content: FeedbackPromptContent
  className?: string
}

function subscribeFeedbackPromptStore(): () => void {
  return () => {}
}

export function FeedbackPrompt({
  projectId,
  content,
  className,
}: FeedbackPromptProps) {
  const promptKey = `${content.promptId}:${projectId}`
  const [closedPromptKey, setClosedPromptKey] = useState<string | null>(null)
  const isDismissedForProject = useSyncExternalStore(
    subscribeFeedbackPromptStore,
    () => hasDismissedFeedbackPrompt(projectId),
    () => true
  )
  const feedbackUrl = useFeedbackUrl({ projectId })
  const isClosed = closedPromptKey === promptKey

  if (!feedbackUrl || isClosed || isDismissedForProject) return null

  return (
    <FeedbackPromptBanner
      content={content}
      feedbackUrl={feedbackUrl}
      className={className}
      onClose={() => setClosedPromptKey(promptKey)}
      onDismiss={() => {
        dismissFeedbackPrompt(projectId)
        setClosedPromptKey(promptKey)
      }}
    />
  )
}

export type { FeedbackPromptContent }
