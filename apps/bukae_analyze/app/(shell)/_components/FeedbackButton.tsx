'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useMemo } from 'react'
import { FeedbackFormButton } from '@/components/feedback/FeedbackFormButton'
import type { CurrentUser } from '@/lib/services/auth'
import { buildFeedbackUrl } from '@/lib/utils/feedbackUrl'

interface FeedbackButtonProps {
  user: CurrentUser | null
}

export function FeedbackButton({ user }: FeedbackButtonProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const queryString = searchParams.toString()
  const projectId = searchParams.get('projectId')
  const feedbackUrl = useMemo(
    () =>
      buildFeedbackUrl(
        {
          formUrl: process.env.NEXT_PUBLIC_FEEDBACK_FORM_URL,
          currentPageEntryId: process.env.NEXT_PUBLIC_FEEDBACK_FORM_CURRENT_PAGE_ENTRY_ID,
          projectIdEntryId: process.env.NEXT_PUBLIC_FEEDBACK_FORM_PROJECT_ID_ENTRY_ID,
          userNameEntryId: process.env.NEXT_PUBLIC_FEEDBACK_FORM_USER_NAME_ENTRY_ID,
          userEmailEntryId: process.env.NEXT_PUBLIC_FEEDBACK_FORM_USER_EMAIL_ENTRY_ID,
        },
        {
          pathname,
          search: queryString,
          projectId,
          userName: user?.name,
          userEmail: user?.email,
        }
      ),
    [pathname, projectId, queryString, user?.email, user?.name]
  )

  return (
    <FeedbackFormButton
      href={feedbackUrl}
      label="피드백 남기기"
      title="피드백 남기기"
    />
  )
}
